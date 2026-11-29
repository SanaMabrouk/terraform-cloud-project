"use client";

import { Button, Card, CardBody, Chip } from "@nextui-org/react";
import NextLink from "next/link";
import { useState } from "react";
import { CartIcon, CheckIcon, HeartIcon } from "@/components/icons";
import { PhoneVisual } from "@/components/store/phone-visual";
import { useStore } from "@/components/store/store-context";
import { formatPrice, isOnSale, type Phone } from "@/lib/types";

export function StockLabel({ stock }: { stock: number }) {
  if (stock === 0) return <span className="text-tiny font-medium text-danger">Out of stock</span>;
  if (stock <= 3) return <span className="text-tiny font-medium text-warning">Only {stock} left</span>;
  return (
    <span className="flex items-center gap-1 text-tiny font-medium text-success">
      <CheckIcon className="h-3.5 w-3.5" /> In stock
    </span>
  );
}

export function ProductCard({ phone }: { phone: Phone }) {
  const { addToCart, isWished, toggleWish, ready } = useStore();
  const [added, setAdded] = useState(false);
  const sale = isOnSale(phone);
  const wished = ready && isWished(phone.id);
  const name = `${phone.brand} ${phone.model}`;

  function onAdd() {
    addToCart(phone.id);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  return (
    <Card shadow="none" className="group border border-default-200 transition-shadow hover:shadow-md">
      <CardBody className="flex flex-col gap-3 p-4">
        <div className="relative">
          {sale && (
            <Chip size="sm" color="danger" radius="sm" className="absolute left-0 top-0 z-10 font-semibold">
              Sale
            </Chip>
          )}
          <Button
            isIconOnly
            size="sm"
            variant="light"
            radius="full"
            aria-label={wished ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`}
            aria-pressed={wished}
            className={`absolute right-0 top-0 z-10 ${wished ? "text-danger" : "text-default-500"}`}
            onPress={() => toggleWish(phone.id)}
          >
            <HeartIcon filled={wished} />
          </Button>
          <NextLink href={`/phones/${phone.id}`} aria-label={name}>
            <PhoneVisual color={phone.color} imageUrl={phone.imageUrl} label={name} className="h-44 transition-transform group-hover:scale-105" />
          </NextLink>
        </div>

        <div className="flex flex-col gap-0.5">
          <NextLink href={`/phones/${phone.id}`} className="font-medium leading-snug hover:text-primary">
            {name}
          </NextLink>
          <span className="text-tiny text-default-500">
            {phone.storageGb} GB · {phone.color}
          </span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-2">
          <div className="flex flex-col">
            {sale && (
              <span className="text-tiny text-default-400 line-through">{formatPrice(phone.compareAtPrice!)}</span>
            )}
            <span className={`text-lg font-bold ${sale ? "text-danger" : ""}`}>{formatPrice(phone.price)}</span>
            <StockLabel stock={phone.stock} />
          </div>
          <Button
            size="sm"
            variant={added ? "flat" : "bordered"}
            color={added ? "success" : "default"}
            radius="full"
            isDisabled={phone.stock === 0}
            aria-label={`Add ${name} to cart`}
            onPress={onAdd}
            startContent={added ? <CheckIcon /> : <CartIcon className="h-4 w-4" />}
          >
            {added ? "Added" : "+"}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
