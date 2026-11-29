"use client";

import { NextUIProvider } from "@nextui-org/react";
import { ThemeProvider } from "next-themes";
import { useRouter } from "next/navigation";
import { StoreProvider } from "@/components/store/store-context";

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    // navigate: lets NextUI links/buttons use the Next.js router (no full page reloads)
    <NextUIProvider navigate={router.push}>
      {/* next-themes toggles the "dark" class on <html> and remembers the choice in localStorage */}
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
        <StoreProvider>{children}</StoreProvider>
      </ThemeProvider>
    </NextUIProvider>
  );
}
