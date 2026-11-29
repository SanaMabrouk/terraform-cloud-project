"use client";

import { Button } from "@nextui-org/react";

/** Shown when a page fails on the server (e.g. database unreachable on a product page). */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-screen-md flex-col items-center gap-4 px-6 py-24 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-default-500">The service is temporarily unavailable. Please try again in a moment.</p>
      <Button color="primary" onPress={reset}>Try again</Button>
    </main>
  );
}
