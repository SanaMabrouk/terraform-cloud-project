"use client";

import { Button } from "@nextui-org/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogoutIcon } from "@/components/icons";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="bordered"
      size="sm"
      isLoading={busy}
      startContent={!busy && <LogoutIcon />}
      onPress={async () => {
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
        router.replace("/");
        router.refresh();
      }}
    >
      Sign out
    </Button>
  );
}
