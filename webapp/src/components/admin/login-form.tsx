"use client";

import { Button, Card, CardBody, CardHeader, Input } from "@nextui-org/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Login failed (HTTP ${res.status})`);
        return;
      }
      router.replace("/admin");
      router.refresh(); // re-render the header so it shows "Admin"
    } catch {
      setError("Network error, please retry");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-sm border border-default-200" shadow="sm">
      <CardHeader className="flex flex-col items-start gap-1">
        <h1 className="text-xl font-bold">Admin sign in</h1>
        <p className="text-small text-default-500">Manage the phonehub catalog.</p>
      </CardHeader>
      <CardBody>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Input name="email" type="email" label="Email" autoComplete="username" isRequired maxLength={254} />
          <Input
            name="password"
            type={showPassword ? "text" : "password"}
            label="Password"
            autoComplete="current-password"
            isRequired
            maxLength={200}
            endContent={
              <button type="button" className="text-tiny text-default-500" onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? "Hide" : "Show"}
              </button>
            }
          />
          {error && (
            <p role="alert" className="text-small text-danger">
              {error}
            </p>
          )}
          <Button type="submit" color="primary" isLoading={submitting}>
            Sign in
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
