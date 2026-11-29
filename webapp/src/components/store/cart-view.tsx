"use client";

import { Button, Card, CardBody, Divider, Spinner, Tooltip } from "@nextui-org/react";
import NextLink from "next/link";
import { useEffect, useMemo } from "react";
import { TrashIcon } from "@/components/icons";
import { PhoneVisual } from "@/components/store/phone-visual";
import { StockLabel } from "@/components/store/product-card";
import { useStore } from "@/components/store/store-context";
import { useProducts } from "@/components/store/use-products";
import { formatPrice } from "@/lib/types";

export function CartView() {
  const { ready, cart, setQty, removeFromCart, clearCart } = useStore();
  const { products, error } = useProducts(cart.map((l) => l.id), ready);

  // Drop lines whose product was deleted by an admin since it was added.
  useEffect(() => {
    if (!products) return;
    const existing = new Set(products.map((p) => p.id));
    cart.filter((l) => !existing.has(l.id)).forEach((l) => removeFromCart(l.id));
  }, [products, cart, removeFromCart]);

  const lines = useMemo(() => {
    if (!products) return [];
    const byId = new Map(products.map((p) => [p.id, p]));
    return cart.flatMap((l) => {
      const p = byId.get(l.id);
      return p ? [{ phone: p, qty: l.qty }] : [];
    });
  }, [cart, products]);

  if (!ready || (cart.length > 0 && !products && !error)) {
    return <Spinner className="mx-auto my-16 block" label="Loading your cart" />;
  }
  if (error) return <p className="text-danger">{error}</p>;
  if (lines.length === 0) {
    return (
      <Card shadow="none" className="border border-default-200">
        <CardBody className="items-center gap-4 py-16 text-center">
          <p className="text-default-500">Your cart is empty.</p>
          <Button as={NextLink} href="/" color="primary">Browse phones</Button>
        </CardBody>
      </Card>
    );
  }

  const purchasable = lines.filter((l) => l.phone.stock > 0);
  const subtotal = purchasable.reduce((sum, l) => sum + l.phone.price * Math.min(l.qty, l.phone.stock), 0);
  const items = purchasable.reduce((sum, l) => sum + Math.min(l.qty, l.phone.stock), 0);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <ul className="flex flex-col gap-3" aria-label="Cart items">
        {lines.map(({ phone, qty }) => {
          const name = `${phone.brand} ${phone.model}`;
          const max = Math.min(phone.stock, 10);
          return (
            <li key={phone.id}>
              <Card shadow="none" className="border border-default-200">
                <CardBody className="flex flex-row items-center gap-4">
                  <NextLink href={`/phones/${phone.id}`} className="w-20 shrink-0">
                    <PhoneVisual color={phone.color} imageUrl={phone.imageUrl} label={name} className="h-20" />
                  </NextLink>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <NextLink href={`/phones/${phone.id}`} className="font-medium hover:text-primary">{name}</NextLink>
                    <span className="text-tiny text-default-500">{phone.storageGb} GB · {phone.color}</span>
                    <StockLabel stock={phone.stock} />
                    {phone.stock > 0 && qty > phone.stock && (
                      <span className="text-tiny text-warning">Only {phone.stock} available: quantity adjusted at checkout</span>
                    )}
                  </div>
                  <div className="flex items-center rounded-full border border-default-300">
                    <Button isIconOnly size="sm" variant="light" radius="full" aria-label={`Decrease ${name}`}
                      onPress={() => setQty(phone.id, qty - 1)}>−</Button>
                    <span className="w-8 text-center" aria-live="polite">{qty}</span>
                    <Button isIconOnly size="sm" variant="light" radius="full" aria-label={`Increase ${name}`}
                      isDisabled={qty >= max} onPress={() => setQty(phone.id, qty + 1)}>+</Button>
                  </div>
                  <span className="w-24 text-right font-semibold">{formatPrice(phone.price * qty)}</span>
                  <Tooltip content="Remove">
                    <Button isIconOnly size="sm" variant="light" color="danger" aria-label={`Remove ${name}`}
                      onPress={() => removeFromCart(phone.id)}>
                      <TrashIcon />
                    </Button>
                  </Tooltip>
                </CardBody>
              </Card>
            </li>
          );
        })}
      </ul>

      <Card shadow="none" className="h-fit border border-default-200">
        <CardBody className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Summary</h2>
          <div className="flex justify-between text-small">
            <span>{items} {items === 1 ? "item" : "items"}</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="flex justify-between text-small text-default-500">
            <span>Delivery</span>
            <span>Free</span>
          </div>
          <Divider />
          <div className="flex justify-between text-lg font-bold">
            <span>Total</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <Button color="primary" isDisabled>Checkout (disabled in this demo)</Button>
          <p className="text-tiny text-default-500">This is a demo store: no payment is taken and no order is placed.</p>
          <Button variant="light" color="danger" size="sm" onPress={clearCart}>Empty cart</Button>
        </CardBody>
      </Card>
    </div>
  );
}
