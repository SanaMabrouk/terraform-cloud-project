"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * Cart and wishlist, kept in the browser (localStorage): no account needed and no data stored
 * on the server. Only product ids and quantities are saved; prices and stock are always
 * reloaded from the API, so the cart never shows a stale price.
 * The "storage" event keeps several open tabs in sync.
 */
export type CartLine = { id: number; qty: number };

type StoreState = {
  ready: boolean;
  cart: CartLine[];
  cartCount: number;
  addToCart: (id: number, qty?: number) => void;
  setQty: (id: number, qty: number) => void;
  removeFromCart: (id: number) => void;
  clearCart: () => void;
  wishlist: number[];
  isWished: (id: number) => boolean;
  toggleWish: (id: number) => void;
  removeFromWishlist: (ids: number[]) => void;
};

const CART_KEY = "phonehub.cart.v1";
const WISH_KEY = "phonehub.wishlist.v1";
const MAX_QTY = 10;

const StoreContext = createContext<StoreState | null>(null);

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const sanitizeCart = (v: unknown): CartLine[] =>
  Array.isArray(v)
    ? v
        .filter((l) => Number.isInteger(l?.id) && Number.isInteger(l?.qty) && l.qty > 0)
        .map((l) => ({ id: l.id, qty: Math.min(l.qty, MAX_QTY) }))
    : [];
const sanitizeIds = (v: unknown): number[] => (Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : []);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);

  useEffect(() => {
    setCart(sanitizeCart(load(CART_KEY, [])));
    setWishlist(sanitizeIds(load(WISH_KEY, [])));
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_KEY) setCart(sanitizeCart(load(CART_KEY, [])));
      if (e.key === WISH_KEY) setWishlist(sanitizeIds(load(WISH_KEY, [])));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, ready]);
  useEffect(() => {
    if (ready) localStorage.setItem(WISH_KEY, JSON.stringify(wishlist));
  }, [wishlist, ready]);

  const addToCart = useCallback((id: number, qty = 1) => {
    setCart((lines) => {
      const found = lines.find((l) => l.id === id);
      if (found) return lines.map((l) => (l.id === id ? { ...l, qty: Math.min(l.qty + qty, MAX_QTY) } : l));
      return [...lines, { id, qty: Math.min(qty, MAX_QTY) }];
    });
  }, []);
  const setQty = useCallback((id: number, qty: number) => {
    setCart((lines) =>
      qty <= 0 ? lines.filter((l) => l.id !== id) : lines.map((l) => (l.id === id ? { ...l, qty: Math.min(qty, MAX_QTY) } : l)),
    );
  }, []);
  const removeFromCart = useCallback((id: number) => setCart((lines) => lines.filter((l) => l.id !== id)), []);
  const clearCart = useCallback(() => setCart([]), []);
  const toggleWish = useCallback(
    (id: number) => setWishlist((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id])),
    [],
  );
  const removeFromWishlist = useCallback(
    (remove: number[]) => setWishlist((ids) => ids.filter((i) => !remove.includes(i))),
    [],
  );

  const value = useMemo<StoreState>(
    () => ({
      ready,
      cart,
      cartCount: cart.reduce((sum, l) => sum + l.qty, 0),
      addToCart,
      setQty,
      removeFromCart,
      clearCart,
      wishlist,
      isWished: (id) => wishlist.includes(id),
      toggleWish,
      removeFromWishlist,
    }),
    [ready, cart, wishlist, addToCart, setQty, removeFromCart, clearCart, toggleWish, removeFromWishlist],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
