import { Crumbs } from "@/components/crumbs";
import { WishlistView } from "@/components/store/wishlist-view";

export const metadata = { title: "Wishlist | phonehub" };

export default function WishlistPage() {
  return (
    <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-6">
      <Crumbs items={[{ label: "Home", href: "/" }, { label: "Wishlist" }]} />
      <h1 className="text-2xl font-bold">Your wishlist</h1>
      <WishlistView />
    </main>
  );
}
