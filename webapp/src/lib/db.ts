import "server-only";
import { Pool, type PoolClient, type PoolConfig, type QueryResultRow } from "pg";
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";
import { MIGRATIONS } from "@/lib/migrations";
import { hashPassword } from "@/lib/password";

/**
 * Database access layer.
 *
 * Configuration (runtime env vars, never baked into the image):
 *  - Local / docker compose:  DATABASE_URL=postgres://user:pass@host:5432/db
 *  - AWS (RDS):               DB_HOST, DB_PORT, DB_NAME, DB_SECRET_ARN, DB_SSL=true, AWS_REGION
 *    The username/password are read from AWS Secrets Manager at runtime: no password in Git,
 *    Terraform variables, user_data or env vars.
 *
 * First admin account (created once, only when the admin_users table is empty):
 *  - Local:  ADMIN_EMAIL + ADMIN_PASSWORD (from the git-ignored .env)
 *  - AWS:    ADMIN_SECRET_ARN -> secret JSON {"email": "...", "password": "..."}
 */

const PG_INVALID_PASSWORD = "28P01";
const SCHEMA_LOCK_ID = 727_001; // serialises migrations when several instances start together

let poolPromise: Promise<Pool> | null = null;
let schemaPromise: Promise<void> | null = null;
let secretsClient: SecretsManagerClient | null = null;

export async function readJsonSecret(secretId: string): Promise<Record<string, unknown>> {
  secretsClient ??= new SecretsManagerClient({ region: process.env.AWS_REGION });
  const out = await secretsClient.send(new GetSecretValueCommand({ SecretId: secretId }));
  return JSON.parse(out.SecretString ?? "{}");
}

async function buildConfig(): Promise<PoolConfig> {
  const base: PoolConfig = {
    max: 5, // small pool: every instance of the Auto Scaling Group shares one small RDS instance
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000, // fail fast instead of hanging the page
    // RDS PostgreSQL 15+ forces TLS; rejectUnauthorized verifies the certificate against the
    // RDS CA bundle added with NODE_EXTRA_CA_CERTS in the Dockerfile.
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  };

  if (process.env.DATABASE_URL) {
    return { ...base, connectionString: process.env.DATABASE_URL };
  }
  if (!process.env.DB_HOST || !process.env.DB_SECRET_ARN) {
    throw new Error("Set DATABASE_URL, or DB_HOST + DB_SECRET_ARN");
  }
  const secret = await readJsonSecret(process.env.DB_SECRET_ARN);
  if (typeof secret.username !== "string" || typeof secret.password !== "string") {
    throw new Error("DB secret is missing username/password fields");
  }
  return {
    ...base,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME ?? "phones",
    user: secret.username,
    password: secret.password,
  };
}

function getPool(): Promise<Pool> {
  poolPromise ??= buildConfig()
    .then((config) => {
      const pool = new Pool(config);
      // An idle connection cut by the server (RDS reboot/failover) must not crash Node.
      pool.on("error", (err) => console.error("[db] idle client error:", err.message));
      return pool;
    })
    .catch((err) => {
      poolPromise = null; // allow a retry on the next request
      throw err;
    });
  return poolPromise;
}

async function resetPool() {
  const old = poolPromise;
  poolPromise = null;
  if (old) await old.then((p) => p.end()).catch(() => undefined);
}

/**
 * Runs fn with the pool. RDS-managed master passwords are rotated automatically: if
 * authentication fails, re-read the secret once and retry.
 */
async function withPool<T>(fn: (pool: Pool) => Promise<T>): Promise<T> {
  try {
    return await fn(await getPool());
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === PG_INVALID_PASSWORD && process.env.DB_SECRET_ARN) {
      console.warn("[db] authentication failed, reloading secret and retrying once");
      await resetPool();
      return fn(await getPool());
    }
    throw err;
  }
}

async function loadAdminCredentials(): Promise<{ email: string; password: string } | null> {
  let email: unknown;
  let password: unknown;
  if (process.env.ADMIN_SECRET_ARN) {
    const secret = await readJsonSecret(process.env.ADMIN_SECRET_ARN);
    email = secret.email;
    password = secret.password;
  } else {
    email = process.env.ADMIN_EMAIL;
    password = process.env.ADMIN_PASSWORD;
  }
  if (typeof email !== "string" || typeof password !== "string") return null;
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || password.length < 12) {
    console.error("[db] admin credentials rejected: valid email and a password of 12+ characters required");
    return null;
  }
  return { email: email.trim().toLowerCase(), password };
}

/** Creates the first admin account if none exists yet. Never overwrites an existing one. */
async function bootstrapAdmin(client: PoolClient) {
  const { rows } = await client.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM admin_users");
  if (rows[0].n > 0) return;
  const creds = await loadAdminCredentials();
  if (!creds) {
    console.warn("[db] no admin account and no admin credentials configured: admin login disabled");
    return;
  }
  await client.query(
    "INSERT INTO admin_users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING",
    [creds.email, await hashPassword(creds.password)],
  );
  console.log(`[db] admin account created for ${creds.email}`);
}

/**
 * Applies pending migrations, then bootstraps the admin account. Instances start at the same
 * time behind the ALB: a Postgres advisory lock makes them run this one at a time.
 */
function ensureSchema(): Promise<void> {
  schemaPromise ??= withPool(async (pool) => {
    const client = await pool.connect();
    try {
      await client.query("SELECT pg_advisory_lock($1)", [SCHEMA_LOCK_ID]);
      await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version    INTEGER     PRIMARY KEY,
          name       TEXT        NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
      const { rows } = await client.query<{ version: number }>("SELECT version FROM schema_migrations");
      const applied = new Set(rows.map((r) => r.version));

      for (const m of MIGRATIONS) {
        if (applied.has(m.version)) continue;
        // One transaction per migration: it is applied completely or not at all.
        await client.query("BEGIN");
        try {
          await client.query(m.sql);
          await client.query("INSERT INTO schema_migrations (version, name) VALUES ($1, $2)", [m.version, m.name]);
          await client.query("COMMIT");
          console.log(`[db] migration ${m.version} applied: ${m.name}`);
        } catch (err) {
          await client.query("ROLLBACK");
          throw err;
        }
      }
      await bootstrapAdmin(client);
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [SCHEMA_LOCK_ID]).catch(() => undefined);
      client.release();
    }
  }).catch((err) => {
    schemaPromise = null; // DB not reachable yet: try again on the next request
    throw err;
  });
  return schemaPromise;
}

export async function query<R extends QueryResultRow>(text: string, params?: unknown[]) {
  await ensureSchema();
  return withPool((pool) => pool.query<R>(text, params));
}

/** Cheap connectivity check used by /api/db (does NOT run migrations). */
export async function ping() {
  const started = Date.now();
  const { rows } = await withPool((pool) =>
    pool.query<{ version: string }>("SELECT version() AS version"),
  );
  return { latencyMs: Date.now() - started, version: rows[0].version };
}
