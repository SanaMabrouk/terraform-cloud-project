"use client";

import { Button, Card, CardBody, Spinner } from "@nextui-org/react";
import NextLink from "next/link";
import { useEffect } from "react";
import { ProductCard } from "@/components/store/product-card";
import { useStore } from "@/components/store/store-context";
import { useProducts } from "@/components/store/use-products";

export function WishlistView() {
  const { ready, wishlist, removeFromWishlist } = useStore();
  const { products, error } = useProducts(wishlist, ready);

  // Forget products that an admin deleted.
  useEffect(() => {
    if (!products) return;
    const existing = new Set(products.map((p) => p.id));
    const gone = wishlist.filter((id) => !existing.has(id));
    if (gone.length) removeFromWishlist(gone);
  }, [products, wishlist, removeFromWishlist]);

  if (!ready || (wishlist.length > 0 && !products && !error)) {
    return <Spinner className="mx-auto my-16 block" label="Loading your wishlist" />;
  }
  if (error) return <p className="text-danger">{error}</p>;
  const visible = (products ?? []).filter((p) => wishlist.includes(p.id));
  if (visible.length === 0) {
    return (
      <Card shadow="none" className="border border-default-200">
        <CardBody className="items-center gap-4 py-16 text-center">
          <p className="text-default-500">Your wishlist is empty. Tap the heart on a phone to save it here.</p>
          <Button as={NextLink} href="/" color="primary">Browse phones</Button>
        </CardBody>
      </Card>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {visible.map((p) => (
        <ProductCard key={p.id} phone={p} />
      ))}
    </div>
  );
}
