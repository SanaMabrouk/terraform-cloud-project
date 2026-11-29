import { Chip } from "@nextui-org/react";
import { Crumbs } from "@/components/crumbs";
import { notFound } from "next/navigation";
import { PhoneVisual } from "@/components/store/phone-visual";
import { ProductActions } from "@/components/store/product-actions";
import { StockLabel } from "@/components/store/product-card";
import { getPhone, parseId } from "@/lib/phones";
import { formatPrice, isOnSale } from "@/lib/types";

export default async function ProductPage({ params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id === null) notFound();
  const phone = await getPhone(id);
  if (!phone) notFound();

  const name = `${phone.brand} ${phone.model}`;
  const sale = isOnSale(phone);
  const specs: [string, string][] = [
    ["Brand", phone.brand],
    ["Model", phone.model],
    ["Storage", `${phone.storageGb} GB`],
    ["Colour", phone.color],
    ["Availability", phone.stock === 0 ? "Out of stock" : `${phone.stock} in stock`],
  ];

  return (
    <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-6">
      <Crumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Phones", href: "/" },
          { label: phone.brand, href: `/?brand=${encodeURIComponent(phone.brand)}` },
          { label: phone.model },
        ]}
      />

      <div className="grid gap-10 md:grid-cols-2">
        <div className="relative rounded-large border border-default-200 bg-default-50 p-8">
          {sale && (
            <Chip color="danger" radius="sm" className="absolute left-4 top-4 font-semibold">
              Sale
            </Chip>
          )}
          <PhoneVisual color={phone.color} imageUrl={phone.imageUrl} label={name} className="h-80" />
        </div>

        <div className="flex flex-col gap-5">
          <div>
            <p className="text-small font-semibold uppercase tracking-wide text-default-500">{phone.brand}</p>
            <h1 className="text-3xl font-bold">{phone.model}</h1>
            <p className="mt-1 text-default-500">
              {phone.storageGb} GB · {phone.color}
            </p>
          </div>

          <div className="flex flex-col gap-1">
            {sale && (
              <span className="text-default-400 line-through">{formatPrice(phone.compareAtPrice!)}</span>
            )}
            <span className={`text-3xl font-bold ${sale ? "text-danger" : ""}`}>{formatPrice(phone.price)}</span>
            {sale && (
              <span className="text-small font-medium text-danger">
                You save {formatPrice(phone.compareAtPrice! - phone.price)}
              </span>
            )}
            <StockLabel stock={phone.stock} />
          </div>

          <ProductActions id={phone.id} stock={phone.stock} name={name} />

          {phone.description && <p className="leading-relaxed text-default-600">{phone.description}</p>}

          <table className="w-full text-small">
            <caption className="mb-2 text-left font-semibold">Specifications</caption>
            <tbody>
              {specs.map(([k, v]) => (
                <tr key={k} className="border-b border-default-200">
                  <th scope="row" className="w-40 py-2 text-left font-normal text-default-500">{k}</th>
                  <td className="py-2">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
