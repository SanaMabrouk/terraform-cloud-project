import { endSession } from "@/lib/auth";
import { isSameOrigin, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: "Cross-origin request refused" }, 403);
  try {
    await endSession(); // deletes the server-side session: the token is useless from now on
  } catch (err) {
    console.error("[api/auth/logout] failed:", (err as Error).message);
  }
  return json({ ok: true });
}
