import { getCurrentAdmin } from "@/lib/auth";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getCurrentAdmin();
  return admin ? json({ email: admin.email }) : json({ error: "Not signed in" }, 401);
}
