"use client";

import { useEffect, useState } from "react";
import type { Phone } from "@/lib/types";

/**
 * Loads fresh product data for a list of ids (cart, wishlist) from GET /api/phones?ids=…
 * Products deleted by an admin simply don't come back, so the caller can drop them.
 */
export function useProducts(ids: number[], enabled: boolean) {
  const [products, setProducts] = useState<Phone[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = [...ids].sort((a, b) => a - b).join(",");

  useEffect(() => {
    if (!enabled) return;
    if (key === "") {
      setProducts([]);
      return;
    }
    const controller = new AbortController();
    fetch(`/api/phones?ids=${key}`, { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = (await res.json()) as { items: Phone[] };
        setProducts(body.items);
        setError(null);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") setError("Could not load the products. Please retry.");
      });
    return () => controller.abort();
  }, [key, enabled]);

  return { products, error };
}
