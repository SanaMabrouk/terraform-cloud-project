"use client";

import { Button, Card, CardBody, CardHeader, Input } from "@nextui-org/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Errors = Partial<Record<"brand" | "model" | "storageGb" | "price" | "form", string>>;

export function PhoneForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setSubmitting(true);
    setErrors({});
    try {
      // 1. The browser calls the API route, which validates and writes to the database.
      const res = await fetch("/api/phones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setErrors(body.errors ?? { form: body.error ?? `Request failed (HTTP ${res.status})` });
        return;
      }
      form.reset();
      // 2. Re-render the server component: it reads the list again, so the new phone appears.
      router.refresh();
    } catch {
      setErrors({ form: "Network error, please retry" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card shadow="sm" className="border border-default-100">
      <CardHeader className="pb-0">
        <h2 className="text-lg font-semibold">Add a phone</h2>
      </CardHeader>
      <CardBody>
        <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
          <Input name="brand" label="Brand" isRequired maxLength={50}
            isInvalid={!!errors.brand} errorMessage={errors.brand} />
          <Input name="model" label="Model" isRequired maxLength={80}
            isInvalid={!!errors.model} errorMessage={errors.model} />
          <div className="flex gap-3">
            <Input name="storageGb" label="Storage" type="number" min={1} step={1} isRequired
              endContent={<span className="text-small text-default-400">GB</span>}
              isInvalid={!!errors.storageGb} errorMessage={errors.storageGb} />
            <Input name="price" label="Price" type="number" min={0} step="0.01" isRequired
              endContent={<span className="text-small text-default-400">EUR</span>}
              isInvalid={!!errors.price} errorMessage={errors.price} />
          </div>
          {errors.form && <p className="text-small text-danger">{errors.form}</p>}
          <Button type="submit" color="primary" isLoading={submitting}>
            Add phone
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
