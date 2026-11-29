import { notFound, redirect } from "next/navigation";
import { Crumbs } from "@/components/crumbs";
import { ProductForm } from "@/components/admin/product-form";
import { getCurrentAdmin } from "@/lib/auth";
import { getPhone, parseId } from "@/lib/phones";

export const metadata = { title: "Edit product | phonehub admin" };

export default async function EditProductPage({ params }: { params: { id: string } }) {
  if (!(await getCurrentAdmin())) redirect("/admin/login");
  const id = parseId(params.id);
  if (id === null) notFound();
  const phone = await getPhone(id);
  if (!phone) notFound();

  return (
    <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-8">
      <Crumbs items={[{ label: "Admin", href: "/admin" }, { label: `Edit #${phone.id}` }]} />
      <h1 className="text-2xl font-bold">
        Edit {phone.brand} {phone.model}
      </h1>
      <ProductForm phone={phone} />
    </main>
  );
}
