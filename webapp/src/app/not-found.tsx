import { Button } from "@nextui-org/react";
import NextLink from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-screen-md flex-col items-center gap-4 px-6 py-24 text-center">
      <p className="text-6xl font-black text-default-300">404</p>
      <h1 className="text-2xl font-bold">This page doesn&apos;t exist</h1>
      <p className="text-default-500">The product may have been removed, or the link is wrong.</p>
      <Button as={NextLink} href="/" color="primary">Back to the catalog</Button>
    </main>
  );
}
