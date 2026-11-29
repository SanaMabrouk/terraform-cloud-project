import "server-only";

export const NO_STORE = { "Cache-Control": "no-store" };

export function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { ...NO_STORE, ...extraHeaders } });
}

/**
 * CSRF defence in depth (the session cookie is already SameSite=Strict): a state-changing
 * request sent by a browser carries an Origin header; it must match the host it was sent to.
 * Behind the ALB the Host header is preserved, so this works unchanged in AWS.
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (curl) send no Origin; they still need the cookie
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Client IP: the ALB appends the real client address to X-Forwarded-For. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function readJson(req: Request): Promise<unknown | undefined> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}
