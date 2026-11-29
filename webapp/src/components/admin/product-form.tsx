"use client";

import { Button, Card, CardBody, Input, Select, SelectItem, Textarea } from "@nextui-org/react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PhoneVisual } from "@/components/store/phone-visual";
import { COLOR_OPTIONS, formatPrice, type Phone } from "@/lib/types";

type Field = "brand" | "model" | "color" | "storageGb" | "price" | "compareAtPrice" | "stock" | "description" | "imageUrl";
type Values = Record<Field, string>;

const toValues = (p?: Phone): Values => ({
  brand: p?.brand ?? "",
  model: p?.model ?? "",
  color: p?.color ?? "Black",
  storageGb: p ? String(p.storageGb) : "128",
  price: p ? String(p.price) : "",
  compareAtPrice: p?.compareAtPrice != null ? String(p.compareAtPrice) : "",
  stock: p ? String(p.stock) : "10",
  description: p?.description ?? "",
  imageUrl: p?.imageUrl ?? "",
});

/** Create (no `phone`) or edit (with `phone`) a product. Validation is enforced by the API. */
export function ProductForm({ phone }: { phone?: Phone }) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(toValues(phone));
  const [errors, setErrors] = useState<Partial<Record<Field | "form", string>>>({});
  const [saving, setSaving] = useState(false);
  const set = (f: Field) => (v: string) => setValues((prev) => ({ ...prev, [f]: v }));
  const colorOptions = COLOR_OPTIONS.includes(values.color) ? COLOR_OPTIONS : [...COLOR_OPTIONS, values.color];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const res = await fetch(phone ? `/api/phones/${phone.id}` : "/api/phones", {
        method: phone ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (res.status === 401) {
        router.replace("/admin/login");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setErrors(body.errors ?? { form: body.error ?? `Save failed (HTTP ${res.status})` });
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setErrors({ form: "Network error, please retry" });
    } finally {
      setSaving(false);
    }
  }

  const err = (f: Field) => ({ isInvalid: !!errors[f], errorMessage: errors[f] });
  const price = Number(values.price);
  const oldPrice = Number(values.compareAtPrice);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Brand" isRequired maxLength={50} value={values.brand} onValueChange={set("brand")} {...err("brand")} />
          <Input label="Model" isRequired maxLength={80} value={values.model} onValueChange={set("model")} {...err("model")} />
          <Select
            label="Colour"
            isRequired
            selectedKeys={[values.color]}
            disallowEmptySelection
            onSelectionChange={(keys) => set("color")(String(Array.from(keys)[0]))}
            {...err("color")}
          >
            {colorOptions.map((c) => (
              <SelectItem key={c}>{c}</SelectItem>
            ))}
          </Select>
          <Input label="Storage" type="number" min={1} step={1} isRequired value={values.storageGb} onValueChange={set("storageGb")}
            endContent={<span className="text-small text-default-400">GB</span>} {...err("storageGb")} />
          <Input label="Price" type="number" min={0} step="0.01" isRequired value={values.price} onValueChange={set("price")}
            endContent={<span className="text-small text-default-400">EUR</span>} {...err("price")} />
          <Input label="Old price (optional)" description="Set a higher old price to show a Sale badge" type="number" min={0} step="0.01"
            value={values.compareAtPrice} onValueChange={set("compareAtPrice")}
            endContent={<span className="text-small text-default-400">EUR</span>} {...err("compareAtPrice")} />
          <Input label="Stock" type="number" min={0} step={1} isRequired value={values.stock} onValueChange={set("stock")} {...err("stock")} />
          <Input label="Image URL (optional)" description="https:// only. Leave empty for the drawn picture" type="url" maxLength={500}
            value={values.imageUrl} onValueChange={set("imageUrl")} {...err("imageUrl")} />
        </div>
        <Textarea label="Description" maxLength={1000} value={values.description} onValueChange={set("description")}
          description={`${values.description.length}/1000`} {...err("description")} />
        {errors.form && <p role="alert" className="text-small text-danger">{errors.form}</p>}
        <div className="flex gap-2">
          <Button type="submit" color="primary" isLoading={saving}>
            {phone ? "Save changes" : "Create product"}
          </Button>
          <Button as={NextLink} href="/admin" variant="light">Cancel</Button>
        </div>
      </form>

      <Card shadow="none" className="h-fit border border-default-200" aria-label="Preview">
        <CardBody className="flex flex-col gap-2">
          <p className="text-tiny font-semibold uppercase text-default-500">Preview</p>
          <PhoneVisual color={values.color} imageUrl={values.imageUrl.startsWith("https://") ? values.imageUrl : null}
            label="Preview" className="h-40" />
          <p className="font-medium">{values.brand || "Brand"} {values.model || "Model"}</p>
          <p className="text-tiny text-default-500">{values.storageGb || "?"} GB · {values.color}</p>
          {oldPrice > price && <span className="text-tiny text-default-400 line-through">{formatPrice(oldPrice)}</span>}
          <p className={`text-lg font-bold ${oldPrice > price ? "text-danger" : ""}`}>
            {Number.isFinite(price) && values.price !== "" ? formatPrice(price) : "—"}
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
