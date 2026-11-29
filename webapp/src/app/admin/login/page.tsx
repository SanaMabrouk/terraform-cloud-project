import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { getCurrentAdmin } from "@/lib/auth";

export const metadata = { title: "Admin sign in | phonehub" };

export default async function LoginPage() {
  if (await getCurrentAdmin()) redirect("/admin"); // already signed in
  return (
    <main className="flex justify-center px-6 py-16">
      <LoginForm />
    </main>
  );
}
