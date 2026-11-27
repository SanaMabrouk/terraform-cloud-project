import "server-only";
import { Pool, type PoolConfig, type QueryResultRow } from "pg";
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";

/**
 * Database access layer.
 *
 * Two ways to configure the connection (runtime env vars, never baked into the image):
 *  - Local / docker compose:  DATABASE_URL=postgres://user:pass@host:5432/db
 *  - AWS (RDS):               DB_HOST, DB_PORT, DB_NAME, DB_SECRET_ARN, DB_SSL=true, AWS_REGION
 *    The username/password are read from AWS Secrets Manager (the secret RDS creates when
 *    `manage_master_user_password = true`). The EC2 instance role grants read access, so
 *    no password ever appears in Git, Terraform variables, user_data or env vars.
 */

const PG_INVALID_PASSWORD = "28P01";
const SCHEMA_LOCK_ID = 727_001; // any constant: serialises schema creation across instances

let poolPromise: Promise<Pool> | null = null;
let schemaPromise: Promise<void> | null = null;

async function readSecret(): Promise<{ user: string; password: string }> {
  const client = new SecretsManagerClient({ region: process.env.AWS_REGION });
  const out = await client.send(
    new GetSecretValueCommand({ SecretId: process.env.DB_SECRET_ARN }),
  );
  const secret = JSON.parse(out.SecretString ?? "{}");
  if (!secret.username || !secret.password) {
    throw new Error("DB secret is missing username/password fields");
  }
  return { user: secret.username, password: secret.password };
}

async function buildConfig(): Promise<PoolConfig> {
  const base: PoolConfig = {
    max: 5, // small pool: each t3.micro instance shares a db.t3.micro (low max_connections)
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000, // fail fast instead of hanging the page
    // RDS PostgreSQL 15+ forces TLS. rejectUnauthorized=true verifies the server certificate
    // against Node's CAs + the RDS CA bundle added via NODE_EXTRA_CA_CERTS in the Dockerfile.
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  };

  if (process.env.DATABASE_URL) {
    return { ...base, connectionString: process.env.DATABASE_URL };
  }

  if (!process.env.DB_HOST || !process.env.DB_SECRET_ARN) {
    throw new Error("Set DATABASE_URL, or DB_HOST + DB_SECRET_ARN");
  }
  const { user, password } = await readSecret();
  return {
    ...base,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME ?? "phones",
    user,
    password,
  };
}

function getPool(): Promise<Pool> {
  poolPromise ??= buildConfig()
    .then((config) => {
      const pool = new Pool(config);
      // An idle connection dropped by the server (RDS reboot/failover) must not crash Node.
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
 * Runs fn with the pool. RDS-managed master passwords are ROTATED automatically (every 7
 * days by default): if authentication fails, re-read the secret once and retry.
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

/**
 * Creates the table (and demo rows) on first use. Several instances start at the same time
 * behind the ALB, so a Postgres advisory lock makes sure only one of them runs it at once.
 */
function ensureSchema(): Promise<void> {
  schemaPromise ??= withPool(async (pool) => {
    const client = await pool.connect();
    try {
      await client.query("SELECT pg_advisory_lock($1)", [SCHEMA_LOCK_ID]);
      await client.query(`
        CREATE TABLE IF NOT EXISTS phones (
          id          SERIAL PRIMARY KEY,
          brand       VARCHAR(50)    NOT NULL,
          model       VARCHAR(80)    NOT NULL,
          storage_gb  INTEGER        NOT NULL CHECK (storage_gb > 0),
          price       NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
          created_at  TIMESTAMPTZ    NOT NULL DEFAULT now()
        )`);
      await client.query(`
        INSERT INTO phones (brand, model, storage_gb, price)
        SELECT * FROM (VALUES
          ('Samsung', 'Galaxy S24', 256, 899.00),
          ('Google',  'Pixel 8',    128, 699.00),
          ('Apple',   'iPhone 15',  128, 969.00)
        ) AS seed(brand, model, storage_gb, price)
        WHERE NOT EXISTS (SELECT 1 FROM phones)`);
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

/** Cheap connectivity check used by /api/db (does NOT create the schema). */
export async function ping() {
  const started = Date.now();
  const { rows } = await withPool((pool) =>
    pool.query<{ version: string }>("SELECT version() AS version"),
  );
  return { latencyMs: Date.now() - started, version: rows[0].version };
}
