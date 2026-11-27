import { Card, CardBody, CardHeader, Chip } from "@nextui-org/react";
import type { Phone } from "@/lib/phones";

const price = new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" });

export function PhoneCard({ phone }: { phone: Phone }) {
  return (
    <Card shadow="sm" className="border border-default-100">
      <CardHeader className="flex flex-col items-start gap-0.5 pb-0">
        <p className="text-tiny font-semibold uppercase tracking-wide text-default-500">
          {phone.brand}
        </p>
        <h3 className="text-lg font-bold">{phone.model}</h3>
      </CardHeader>
      <CardBody className="flex flex-row items-center justify-between">
        <Chip size="sm" variant="flat" color="secondary">
          {phone.storageGb} GB
        </Chip>
        <span className="text-xl font-semibold">{price.format(phone.price)}</span>
      </CardBody>
    </Card>
  );
}
