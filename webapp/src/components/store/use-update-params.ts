"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
 * Filters live in the URL (?brand=Apple&min=200…): the server renders the matching products,
 * and every filtered view is shareable/bookmarkable. Changing a filter resets to page 1.
 */
export function useUpdateParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return useCallback(
    (mutate: (p: URLSearchParams) => void, { keepPage = false } = {}) => {
      const next = new URLSearchParams(params.toString());
      mutate(next);
      if (!keepPage) next.delete("page");
      const qs = next.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, params],
  );
}
