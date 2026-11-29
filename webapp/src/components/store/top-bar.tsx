import { CheckIcon, ServerIcon } from "@/components/icons";
import type { InstanceInfo } from "@/lib/instance";

/**
 * Thin bar above the header. Left: which server answered (the load-balancing demo: refresh the
 * page behind the ALB and watch the host change). Right: store messages.
 */
export function TopBar({ instance }: { instance: InstanceInfo }) {
  return (
    <div className="border-b border-default-200 bg-default-100 text-tiny text-default-600">
      <div className="mx-auto flex max-w-screen-xl flex-wrap items-center justify-between gap-2 px-6 py-1.5">
        <span className="flex items-center gap-1.5">
          <ServerIcon className="h-3.5 w-3.5 text-primary" />
          Served by <strong className="font-mono text-foreground" data-testid="hostname">{instance.hostname}</strong>
          <span className="text-default-400">·</span> Instance{" "}
          <span className="font-mono">{instance.instanceId ?? "local"}</span>
          <span className="text-default-400">·</span> AZ{" "}
          <span className="font-mono">{instance.availabilityZone ?? "n/a"}</span>
        </span>
        <span className="hidden items-center gap-1.5 sm:flex">
          <CheckIcon className="h-3.5 w-3.5 text-success" /> Demo store: browse freely, no payments
        </span>
      </div>
    </div>
  );
}
