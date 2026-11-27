import "server-only";
import os from "node:os";

export type InstanceInfo = {
  hostname: string; // os.hostname(): the EC2 hostname when the container runs with --hostname
  instanceId: string | null; // from EC2 instance metadata (null when not on EC2)
  availabilityZone: string | null;
};

const IMDS = "http://169.254.169.254/latest";

/**
 * Reads the EC2 instance ID and AZ with IMDSv2 (session token required, which protects
 * against SSRF-style metadata theft; the launch template will enforce IMDSv2-only).
 * From inside a Docker container the request crosses one extra network hop, so the
 * launch template must set http_put_response_hop_limit = 2.
 */
async function fetchMetadata() {
  if (process.env.IMDS_DISABLED === "true") return { instanceId: null, availabilityZone: null };
  try {
    const tokenRes = await fetch(`${IMDS}/api/token`, {
      method: "PUT",
      headers: { "X-aws-ec2-metadata-token-ttl-seconds": "21600" },
      signal: AbortSignal.timeout(1000),
      cache: "no-store",
    });
    if (!tokenRes.ok) throw new Error(`IMDS token: HTTP ${tokenRes.status}`);
    const token = await tokenRes.text();

    const get = async (path: string) => {
      const res = await fetch(`${IMDS}/meta-data/${path}`, {
        headers: { "X-aws-ec2-metadata-token": token },
        signal: AbortSignal.timeout(1000),
        cache: "no-store",
      });
      return res.ok ? res.text() : null;
    };
    const [instanceId, availabilityZone] = await Promise.all([
      get("instance-id"),
      get("placement/availability-zone"),
    ]);
    return { instanceId, availabilityZone };
  } catch {
    return { instanceId: null, availabilityZone: null }; // not on EC2 (local dev)
  }
}

// An instance never changes ID or AZ: fetch once per process, then reuse.
let metadata: ReturnType<typeof fetchMetadata> | null = null;

export async function getInstanceInfo(): Promise<InstanceInfo> {
  metadata ??= fetchMetadata();
  return { hostname: os.hostname(), ...(await metadata) };
}
