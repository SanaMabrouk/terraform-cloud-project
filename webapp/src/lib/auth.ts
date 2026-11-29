import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { query } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { isSameOrigin, json } from "@/lib/http";

/**
 * Admin authentication with SERVER-SIDE sessions.
 * - The browser only holds a random 256-bit token in an HttpOnly cookie (JavaScript can't read it).
 * - The database stores only the SHA-256 of that token: a database leak doesn't give usable sessions.
 * - Logout deletes the row, so a session can be revoked immediately (unlike a stateless JWT).
 */
export const SESSION_COOKIE = "pc_session";
const SESSION_HOURS = 8;

export type Admin = { id: number; email: string };

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

// Compared against when the email doesn't exist, so the response time is the same either way
// and doesn't reveal which emails have an account.
let dummyHash: Promise<string> | null = null;

export async function authenticate(email: string, password: string): Promise<Admin | null> {
  const { rows } = await query<{ id: number; email: string; password_hash: string }>(
    "SELECT id, email, password_hash FROM admin_users WHERE email = $1",
    [email.trim().toLowerCase()],
  );
  const row = rows[0];
  dummyHash ??= hashPassword(randomBytes(16).toString("hex"));
  const ok = await verifyPassword(password, row?.password_hash ?? (await dummyHash));
  return row && ok ? { id: row.id, email: row.email } : null;
}

export async function startSession(adminId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await query("DELETE FROM admin_sessions WHERE expires_at < now()"); // housekeeping
  await query("INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)", [
    sha256(token),
    adminId,
    expires,
  ]);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true, // not readable by JavaScript: protects against token theft through XSS
    sameSite: "strict", // never sent on cross-site requests: protects against CSRF
    secure: process.env.COOKIE_SECURE === "true", // true once the ALB serves HTTPS
    path: "/",
    expires,
  });
}

export async function endSession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) await query("DELETE FROM admin_sessions WHERE token_hash = $1", [sha256(token)]);
  cookies().delete(SESSION_COOKIE);
}

/**
 * The admin behind the current request, or null. Visitors without a cookie cost no DB query.
 * Never throws: the storefront must still render when the database is unreachable.
 */
export async function getCurrentAdmin(): Promise<Admin | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  try {
    const { rows } = await query<Admin>(
      `SELECT a.id, a.email FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [sha256(token)],
    );
    return rows[0] ?? null;
  } catch (err) {
    console.error("[auth] session lookup failed:", (err as Error).message);
    return null;
  }
}

/** Guard for state-changing API routes: same origin + valid admin session. */
export async function requireAdmin(req: Request): Promise<Admin | Response> {
  if (!isSameOrigin(req)) return json({ error: "Cross-origin request refused" }, 403);
  const admin = await getCurrentAdmin();
  return admin ?? json({ error: "Authentication required" }, 401);
}
