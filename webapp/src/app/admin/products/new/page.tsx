import { redirect } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { ProductForm } from "@/components/admin/product-form";
import { getCurrentAdmin } from "@/lib/auth";

export const metadata = { title: "New product | phonehub admin" };

export default async function NewProductPage() {
  if (!(await getCurrentAdmin())) redirect("/admin/login");
  return (
    <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-8">
      <Crumbs items={[{ label: "Admin", href: "/admin" }, { label: "New product" }]} />
      <h1 className="text-2xl font-bold">New product</h1>
      <ProductForm />
    </main>
  );
}
