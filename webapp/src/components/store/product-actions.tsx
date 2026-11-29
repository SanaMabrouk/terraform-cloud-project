"use client";

import { Button } from "@nextui-org/react";
import NextLink from "next/link";
import { useState } from "react";
import { CartIcon, CheckIcon, HeartIcon } from "@/components/icons";
import { useStore } from "@/components/store/store-context";

/** Quantity picker + add to cart + wishlist, on the product detail page. */
export function ProductActions({ id, stock, name }: { id: number; stock: number; name: string }) {
  const { addToCart, isWished, toggleWish, ready } = useStore();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const max = Math.min(stock, 10);
  const wished = ready && isWished(id);

  return (
    <div className="flex flex-col gap-3">
      {stock > 0 && (
        <div className="flex items-center gap-3">
          <span className="text-small text-default-500">Quantity</span>
          <div className="flex items-center rounded-full border border-default-300">
            <Button isIconOnly size="sm" variant="light" radius="full" aria-label="Decrease quantity"
              isDisabled={qty <= 1} onPress={() => setQty((q) => Math.max(1, q - 1))}>
              −
            </Button>
            <span className="w-8 text-center font-medium" aria-live="polite">{qty}</span>
            <Button isIconOnly size="sm" variant="light" radius="full" aria-label="Increase quantity"
              isDisabled={qty >= max} onPress={() => setQty((q) => Math.min(max, q + 1))}>
              +
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          color={added ? "success" : "primary"}
          size="lg"
          isDisabled={stock === 0}
          startContent={added ? <CheckIcon /> : <CartIcon />}
          onPress={() => {
            addToCart(id, qty);
            setAdded(true);
            setTimeout(() => setAdded(false), 1500);
          }}
        >
          {stock === 0 ? "Out of stock" : added ? "Added to cart" : "Add to cart"}
        </Button>
        <Button
          size="lg"
          variant="bordered"
          aria-pressed={wished}
          className={wished ? "text-danger" : ""}
          startContent={<HeartIcon filled={wished} />}
          onPress={() => toggleWish(id)}
          aria-label={wished ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`}
        >
          {wished ? "In wishlist" : "Wishlist"}
        </Button>
        {added && (
          <Button as={NextLink} href="/cart" size="lg" variant="light">
            View cart
          </Button>
        )}
      </div>
    </div>
  );
}
