import os from "node:os";
import { ping } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Database connectivity check (for the demo and troubleshooting, NOT the ALB health check). */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const { latencyMs, version } = await ping();
    return Response.json({ status: "ok", hostname: os.hostname(), latencyMs, version }, { headers });
  } catch (err) {
    // Log the real error server-side; return a generic message (don't leak internals publicly).
    console.error("[api/db] database check failed:", (err as Error).message);
    return Response.json(
      { status: "error", hostname: os.hostname(), error: "Database unreachable" },
      { status: 503, headers },
    );
  }
}
