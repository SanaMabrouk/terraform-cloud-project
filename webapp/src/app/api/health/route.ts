import os from "node:os";

export const dynamic = "force-dynamic";

/**
 * ALB target group health check.
 * Deliberately does NOT query the database: if RDS has a short outage, a DB-dependent health
 * check would mark EVERY instance unhealthy, the ASG would terminate and replace them all,
 * and a small DB hiccup would become a full outage. "Healthy" here = "this Node process
 * can answer HTTP requests".
 */
export function GET() {
  return Response.json(
    { status: "ok", hostname: os.hostname(), uptimeSeconds: Math.round(process.uptime()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
