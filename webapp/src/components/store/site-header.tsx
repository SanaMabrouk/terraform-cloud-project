"use client";

import { Badge, Button, Input } from "@nextui-org/react";
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { CartIcon, HeartIcon, SearchIcon, UserIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { useStore } from "@/components/store/store-context";

function SearchBox() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = pathname === "/" ? params.get("q") ?? "" : "";
  const [value, setValue] = useState(current);
  useEffect(() => setValue(current), [current]); // keep in sync when filters are cleared

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams(pathname === "/" ? params.toString() : "");
    if (value.trim()) next.set("q", value.trim());
    else next.delete("q");
    next.delete("page");
    router.push(`/?${next.toString()}`);
  }

  return (
    <form onSubmit={onSubmit} role="search" className="w-full max-w-xl">
      <Input
        aria-label="Search phones"
        placeholder="What are you looking for?"
        value={value}
        onValueChange={setValue}
        radius="full"
        variant="bordered"
        maxLength={100}
        endContent={
          <button type="submit" aria-label="Search" className="text-default-500 hover:text-foreground">
            <SearchIcon />
          </button>
        }
      />
    </form>
  );
}

function CountBadge({ count, children }: { count: number; children: React.ReactNode }) {
  return (
    <Badge content={count} color="danger" size="sm" isInvisible={count === 0} shape="circle">
      {children}
    </Badge>
  );
}

export function SiteHeader({ adminEmail }: { adminEmail: string | null }) {
  const { cartCount, wishlist, ready } = useStore();
  return (
    <header className="sticky top-0 z-40 border-b border-default-200 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-screen-xl items-center gap-6 px-6 py-3">
        <NextLink href="/" className="shrink-0 text-2xl font-black tracking-tight">
          phone<span className="text-primary">hub</span>
        </NextLink>
        <div className="hidden flex-1 justify-center md:flex">
          <Suspense fallback={<div className="h-10 w-full max-w-xl" />}>
            <SearchBox />
          </Suspense>
        </div>
        <nav className="ml-auto flex items-center gap-1" aria-label="Account and shopping">
          <Button
            as={NextLink}
            href={adminEmail ? "/admin" : "/admin/login"}
            variant="light"
            size="sm"
            startContent={<UserIcon />}
            className="hidden sm:flex"
          >
            {adminEmail ? "Admin" : "Sign in"}
          </Button>
          <Button as={NextLink} href="/wishlist" isIconOnly variant="light" aria-label="Wishlist">
            <CountBadge count={ready ? wishlist.length : 0}>
              <HeartIcon />
            </CountBadge>
          </Button>
          <Button as={NextLink} href="/cart" isIconOnly variant="light" aria-label="Cart">
            <CountBadge count={ready ? cartCount : 0}>
              <CartIcon />
            </CountBadge>
          </Button>
          <div className="ml-2">
            <ThemeToggle />
          </div>
        </nav>
      </div>
      <div className="px-6 pb-3 md:hidden">
        <Suspense fallback={null}>
          <SearchBox />
        </Suspense>
      </div>
    </header>
  );
}
