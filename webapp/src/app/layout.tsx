import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Phone Catalog | AWS Terraform demo",
  description: "Full-stack Next.js demo running behind an AWS Application Load Balancer",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: next-themes adds the theme class before React hydrates
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} font-[family-name:var(--font-geist-sans)] min-h-screen bg-background text-foreground antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
