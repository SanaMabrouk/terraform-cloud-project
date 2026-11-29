import { authenticate, startSession } from "@/lib/auth";
import { clientIp, isSameOrigin, json, readJson } from "@/lib/http";
import { checkLoginRate, resetLoginRate } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Cross-origin request refused" }, 403);

  const ip = clientIp(req);
  const rate = checkLoginRate(ip);
  if (!rate.allowed) {
    return json({ error: "Too many login attempts. Try again later." }, 429, {
      "Retry-After": String(rate.retryAfterSec),
    });
  }

  const body = (await readJson(req)) as { email?: unknown; password?: unknown } | undefined;
  const email = typeof body?.email === "string" ? body.email : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password || email.length > 254 || password.length > 200) {
    return json({ error: "Email and password are required" }, 400);
  }

  try {
    const admin = await authenticate(email, password);
    // Same message for "unknown email" and "wrong password": don't reveal which accounts exist.
    if (!admin) return json({ error: "Invalid email or password" }, 401);
    resetLoginRate(ip);
    await startSession(admin.id);
    return json({ email: admin.email });
  } catch (err) {
    console.error("[api/auth/login] failed:", (err as Error).message);
    return json({ error: "Login is temporarily unavailable" }, 503);
  }
}
