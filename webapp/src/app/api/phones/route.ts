import { requireAdmin } from "@/lib/auth";
import { json, readJson } from "@/lib/http";
import { createPhone, filtersFromUrl, listPhones, validatePhoneInput } from "@/lib/phones";

export const dynamic = "force-dynamic";

/**
 * GET /api/phones: public catalog search.
 *   ?q=pixel&brand=Google&brand=Apple&color=Blue&min=100&max=900&sale=1&stock=1&sort=price-asc&page=2
 *   ?ids=1,2,3 (used by the cart and wishlist to load fresh prices and stock)
 */
export async function GET(req: Request) {
  try {
    return json(await listPhones(filtersFromUrl(new URL(req.url))));
  } catch (err) {
    console.error("[api/phones] list failed:", (err as Error).message);
    return json({ error: "Database unreachable" }, 503);
  }
}

/** POST /api/phones: create a product (admin only). */
export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth instanceof Response) return auth;

  const body = await readJson(req);
  if (body === undefined) return json({ error: "Body must be valid JSON" }, 400);
  const result = validatePhoneInput(body);
  if (!result.ok) return json({ errors: result.errors }, 400);

  try {
    return json(await createPhone(result.value), 201);
  } catch (err) {
    console.error("[api/phones] insert failed:", (err as Error).message);
    return json({ error: "Could not save the product, database unreachable" }, 503);
  }
}
