import { Crumbs } from "@/components/crumbs";
import { CartView } from "@/components/store/cart-view";

export const metadata = { title: "Cart | phonehub" };

export default function CartPage() {
  return (
    <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-6">
      <Crumbs items={[{ label: "Home", href: "/" }, { label: "Cart" }]} />
      <h1 className="text-2xl font-bold">Your cart</h1>
      <CartView />
    </main>
  );
}
