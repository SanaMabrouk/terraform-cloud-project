import { Button, Card, CardBody } from "@nextui-org/react";
import NextLink from "next/link";
import { redirect } from "next/navigation";
import { PlusIcon } from "@/components/icons";
import { LogoutButton } from "@/components/admin/logout-button";
import { ProductsTable } from "@/components/admin/products-table";
import { getCurrentAdmin } from "@/lib/auth";
import { listAllPhones } from "@/lib/phones";
import { formatPrice, isOnSale } from "@/lib/types";

export const metadata = { title: "Admin | phonehub" };

export default async function AdminPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login"); // the page itself checks the session, not only the menu

  const phones = await listAllPhones();
  const stats = [
    { label: "Products", value: String(phones.length) },
    { label: "Out of stock", value: String(phones.filter((p) => p.stock === 0).length) },
    { label: "On sale", value: String(phones.filter(isOnSale).length) },
    { label: "Stock value", value: formatPrice(phones.reduce((s, p) => s + p.price * p.stock, 0)) },
  ];

  return (
    <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Catalog administration</h1>
          <p className="text-small text-default-500">Signed in as {admin.email}</p>
        </div>
        <div className="flex gap-2">
          <Button as={NextLink} href="/admin/products/new" color="primary" startContent={<PlusIcon />}>
            New product
          </Button>
          <LogoutButton />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} shadow="none" className="border border-default-200">
            <CardBody>
              <p className="text-small text-default-500">{s.label}</p>
              <p className="text-2xl font-bold">{s.value}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      <ProductsTable phones={phones} />
    </main>
  );
}
