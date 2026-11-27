import "server-only";
import { query } from "@/lib/db";

export type Phone = {
  id: number;
  brand: string;
  model: string;
  storageGb: number;
  price: number;
  createdAt: string; // ISO string: plain data that can be passed to client components
};

export type NewPhone = Omit<Phone, "id" | "createdAt">;

type PhoneRow = {
  id: number;
  brand: string;
  model: string;
  storage_gb: number;
  price: number;
  created_at: Date;
};

const toPhone = (r: PhoneRow): Phone => ({
  id: r.id,
  brand: r.brand,
  model: r.model,
  storageGb: r.storage_gb,
  price: r.price,
  createdAt: r.created_at.toISOString(),
});

// NUMERIC comes back from pg as a string; cast to float8 so the app gets a number.
const COLUMNS = "id, brand, model, storage_gb, price::float8 AS price, created_at";

export async function listPhones(): Promise<Phone[]> {
  const { rows } = await query<PhoneRow>(
    `SELECT ${COLUMNS} FROM phones ORDER BY created_at DESC, id DESC LIMIT 100`,
  );
  return rows.map(toPhone);
}

export async function createPhone(p: NewPhone): Promise<Phone> {
  // Parameterised query ($1..$4): user input is never concatenated into SQL (no injection).
  const { rows } = await query<PhoneRow>(
    `INSERT INTO phones (brand, model, storage_gb, price)
     VALUES ($1, $2, $3, $4)
     RETURNING ${COLUMNS}`,
    [p.brand, p.model, p.storageGb, p.price],
  );
  return toPhone(rows[0]);
}

/** Server-side validation: the browser form can be bypassed (curl), the API cannot. */
export function validateNewPhone(
  input: unknown,
): { ok: true; value: NewPhone } | { ok: false; errors: Record<string, string> } {
  const body = (input ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const brand = typeof body.brand === "string" ? body.brand.trim() : "";
  const model = typeof body.model === "string" ? body.model.trim() : "";
  const storageGb = Number(body.storageGb);
  const price = Number(body.price);

  if (brand.length < 1 || brand.length > 50) errors.brand = "Brand is required (max 50 characters)";
  if (model.length < 1 || model.length > 80) errors.model = "Model is required (max 80 characters)";
  if (!Number.isInteger(storageGb) || storageGb < 1 || storageGb > 4096)
    errors.storageGb = "Storage must be a whole number of GB between 1 and 4096";
  if (!Number.isFinite(price) || price < 0 || price > 100_000)
    errors.price = "Price must be between 0 and 100000";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { brand, model, storageGb, price: Math.round(price * 100) / 100 } };
}
