import { requireAdmin } from "@/lib/auth";
import { json, readJson } from "@/lib/http";
import { deletePhone, getPhone, parseId, updatePhone, validatePhoneInput } from "@/lib/phones";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

const dbError = (action: string, err: unknown) => {
  console.error(`[api/phones/:id] ${action} failed:`, (err as Error).message);
  return json({ error: "Database unreachable" }, 503);
};

/** GET /api/phones/:id: public product details. */
export async function GET(_req: Request, { params }: Ctx) {
  const id = parseId(params.id);
  if (id === null) return json({ error: "Invalid product id" }, 400);
  try {
    const phone = await getPhone(id);
    return phone ? json(phone) : json({ error: "Product not found" }, 404);
  } catch (err) {
    return dbError("read", err);
  }
}

/** PUT /api/phones/:id: replace all editable fields (admin only). */
export async function PUT(req: Request, { params }: Ctx) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;

  const id = parseId(params.id);
  if (id === null) return json({ error: "Invalid product id" }, 400);
  const body = await readJson(req);
  if (body === undefined) return json({ error: "Body must be valid JSON" }, 400);
  const result = validatePhoneInput(body);
  if (!result.ok) return json({ errors: result.errors }, 400);

  try {
    const phone = await updatePhone(id, result.value);
    return phone ? json(phone) : json({ error: "Product not found" }, 404);
  } catch (err) {
    return dbError("update", err);
  }
}

/** DELETE /api/phones/:id (admin only). 204 = deleted, 404 = did not exist. */
export async function DELETE(req: Request, { params }: Ctx) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;

  const id = parseId(params.id);
  if (id === null) return json({ error: "Invalid product id" }, 400);
  try {
    const deleted = await deletePhone(id);
    return deleted ? new Response(null, { status: 204 }) : json({ error: "Product not found" }, 404);
  } catch (err) {
    return dbError("delete", err);
  }
}
