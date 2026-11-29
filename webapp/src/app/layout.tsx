import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";
import { TopBar } from "@/components/store/top-bar";
import { SiteHeader } from "@/components/store/site-header";
import { CategoryNav } from "@/components/store/category-nav";
import { SiteFooter } from "@/components/store/site-footer";
import { getInstanceInfo } from "@/lib/instance";
import { getCurrentAdmin } from "@/lib/auth";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});

// Every page is rendered per request, on the instance that receives it: the "served by"
// bar shows the real host, and the catalog always shows current data. Never pre-rendered at build.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "phonehub | Phone store demo on AWS",
  description: "Full-stack Next.js demo store running behind an AWS Application Load Balancer",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [instance, admin] = await Promise.all([getInstanceInfo(), getCurrentAdmin()]);
  return (
    // suppressHydrationWarning: next-themes adds the theme class before React hydrates
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} font-[family-name:var(--font-geist-sans)] min-h-screen bg-background text-foreground antialiased`}
      >
        <Providers>
          <TopBar instance={instance} />
          <SiteHeader adminEmail={admin?.email ?? null} />
          <CategoryNav />
          {children}
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
