import "server-only";
import { query } from "@/lib/db";
import type { Phone, PhoneInput, PhoneFilters, Facets, SortKey } from "@/lib/types";
import { SORT_KEYS, PAGE_SIZE } from "@/lib/types";

/* ------------------------------------------------------------------ rows */

type PhoneRow = {
  id: number;
  brand: string;
  model: string;
  storage_gb: number;
  price: number;
  compare_at_price: number | null;
  color: string;
  stock: number;
  description: string;
  image_url: string | null;
  created_at: Date;
  updated_at: Date;
};

const toPhone = (r: PhoneRow): Phone => ({
  id: r.id,
  brand: r.brand,
  model: r.model,
  storageGb: r.storage_gb,
  price: r.price,
  compareAtPrice: r.compare_at_price,
  color: r.color,
  stock: r.stock,
  description: r.description,
  imageUrl: r.image_url,
  createdAt: r.created_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
});

// NUMERIC comes back from pg as a string; cast to float8 so the app gets numbers.
const COLUMNS = `id, brand, model, storage_gb, price::float8 AS price,
  compare_at_price::float8 AS compare_at_price, color, stock, description, image_url,
  created_at, updated_at`;

/* --------------------------------------------------------------- filters */

type Params = Record<string, string | string[] | undefined>;
const many = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function numberOrNull(v: string | undefined) {
  if (v === undefined || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Turns URL query parameters into a safe, bounded filter object (never trusts raw input). */
export function parseFilters(params: Params): PhoneFilters {
  const clean = (values: string[], max: number) =>
    Array.from(new Set(values.map((v) => v.trim()).filter((v) => v.length > 0 && v.length <= max))).slice(0, 20);
  const sort = one(params.sort);
  const page = Number(one(params.page) ?? "1");
  const ids = one(params.ids)
    ?.split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 100);

  return {
    q: (one(params.q) ?? "").trim().slice(0, 100),
    brands: clean(many(params.brand), 50),
    colors: clean(many(params.color), 30),
    minPrice: numberOrNull(one(params.min)),
    maxPrice: numberOrNull(one(params.max)),
    onSale: one(params.sale) === "1",
    inStock: one(params.stock) === "1",
    sort: SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : "relevant",
    page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
    ids: ids && ids.length > 0 ? ids : null,
  };
}

/** Same as parseFilters, for a URL (API routes). Keeps repeated keys like ?brand=A&brand=B. */
export function filtersFromUrl(url: URL): PhoneFilters {
  const params: Params = {};
  url.searchParams.forEach((value, key) => {
    const prev = params[key];
    params[key] = prev === undefined ? value : [...many(prev), value];
  });
  return parseFilters(params);
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Builds a parameterised WHERE clause. User input only ever goes into $1, $2… placeholders,
 * never into the SQL text itself: no SQL injection is possible.
 * `exclude` drops one filter, to compute facet counts ("how many if I also tick this brand").
 */
function buildWhere(f: PhoneFilters, exclude?: "brand" | "color") {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };

  if (f.q) clauses.push(`(brand || ' ' || model) ILIKE ${p(`%${escapeLike(f.q)}%`)} ESCAPE '\\'`);
  if (exclude !== "brand" && f.brands.length) clauses.push(`brand = ANY(${p(f.brands)}::text[])`);
  if (exclude !== "color" && f.colors.length) clauses.push(`color = ANY(${p(f.colors)}::text[])`);
  if (f.minPrice !== null) clauses.push(`price >= ${p(f.minPrice)}`);
  if (f.maxPrice !== null) clauses.push(`price <= ${p(f.maxPrice)}`);
  if (f.onSale) clauses.push(`compare_at_price IS NOT NULL AND compare_at_price > price`);
  if (f.inStock) clauses.push(`stock > 0`);
  if (f.ids) clauses.push(`id = ANY(${p(f.ids)}::int[])`);

  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", params };
}

const ORDER_BY: Record<SortKey, string> = {
  relevant: "(stock > 0) DESC, (compare_at_price IS NOT NULL) DESC, created_at DESC, id DESC",
  "price-asc": "price ASC, id ASC",
  "price-desc": "price DESC, id DESC",
  newest: "created_at DESC, id DESC",
  name: "brand ASC, model ASC",
};

/* --------------------------------------------------------------- queries */

export async function listPhones(f: PhoneFilters) {
  const { where, params } = buildWhere(f);
  const limit = f.ids ? 100 : PAGE_SIZE;
  const offset = f.ids ? 0 : (f.page - 1) * PAGE_SIZE;

  const [count, rows] = await Promise.all([
    query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM phones ${where}`, params),
    query<PhoneRow>(
      `SELECT ${COLUMNS} FROM phones ${where} ORDER BY ${ORDER_BY[f.sort]}
       LIMIT ${limit} OFFSET ${offset}`,
      params,
    ),
  ]);
  const total = count.rows[0].total;
  return {
    items: rows.rows.map(toPhone),
    total,
    page: f.ids ? 1 : f.page,
    pageSize: limit,
    pageCount: Math.max(1, Math.ceil(total / limit)),
  };
}

/** Counts per brand / colour for the filter sidebar, plus the overall price range. */
export async function getFacets(f: PhoneFilters): Promise<Facets> {
  const byBrand = buildWhere(f, "brand");
  const byColor = buildWhere(f, "color");
  const [allBrands, brandCounts, allColors, colorCounts, range] = await Promise.all([
    query<{ name: string }>("SELECT DISTINCT brand AS name FROM phones ORDER BY name"),
    query<{ name: string; count: number }>(
      `SELECT brand AS name, COUNT(*)::int AS count FROM phones ${byBrand.where} GROUP BY brand`,
      byBrand.params,
    ),
    query<{ name: string }>("SELECT DISTINCT color AS name FROM phones ORDER BY name"),
    query<{ name: string; count: number }>(
      `SELECT color AS name, COUNT(*)::int AS count FROM phones ${byColor.where} GROUP BY color`,
      byColor.params,
    ),
    query<{ min: number | null; max: number | null }>(
      "SELECT MIN(price)::float8 AS min, MAX(price)::float8 AS max FROM phones",
    ),
  ]);
  const withCounts = (all: { name: string }[], counts: { name: string; count: number }[]) => {
    const map = new Map(counts.map((c) => [c.name, c.count]));
    return all.map((a) => ({ name: a.name, count: map.get(a.name) ?? 0 }));
  };
  return {
    brands: withCounts(allBrands.rows, brandCounts.rows),
    colors: withCounts(allColors.rows, colorCounts.rows),
    priceRange: {
      min: Math.floor(range.rows[0].min ?? 0),
      max: Math.ceil(range.rows[0].max ?? 0),
    },
  };
}

export async function listAllPhones(): Promise<Phone[]> {
  const { rows } = await query<PhoneRow>(
    `SELECT ${COLUMNS} FROM phones ORDER BY updated_at DESC, id DESC LIMIT 500`,
  );
  return rows.map(toPhone);
}

export async function getPhone(id: number): Promise<Phone | null> {
  const { rows } = await query<PhoneRow>(`SELECT ${COLUMNS} FROM phones WHERE id = $1`, [id]);
  return rows[0] ? toPhone(rows[0]) : null;
}

const VALUES = (p: PhoneInput) => [
  p.brand, p.model, p.storageGb, p.price, p.compareAtPrice, p.color, p.stock, p.description, p.imageUrl,
];

export async function createPhone(p: PhoneInput): Promise<Phone> {
  const { rows } = await query<PhoneRow>(
    `INSERT INTO phones (brand, model, storage_gb, price, compare_at_price, color, stock, description, image_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${COLUMNS}`,
    VALUES(p),
  );
  return toPhone(rows[0]);
}

export async function updatePhone(id: number, p: PhoneInput): Promise<Phone | null> {
  const { rows } = await query<PhoneRow>(
    `UPDATE phones SET brand = $1, model = $2, storage_gb = $3, price = $4, compare_at_price = $5,
       color = $6, stock = $7, description = $8, image_url = $9, updated_at = now()
     WHERE id = $10
     RETURNING ${COLUMNS}`,
    [...VALUES(p), id],
  );
  return rows[0] ? toPhone(rows[0]) : null;
}

export async function deletePhone(id: number): Promise<boolean> {
  const { rowCount } = await query("DELETE FROM phones WHERE id = $1", [id]);
  return (rowCount ?? 0) > 0;
}

/* ------------------------------------------------------------ validation */

export function parseId(value: string): number | null {
  return /^\d{1,9}$/.test(value) && Number(value) > 0 ? Number(value) : null;
}

/** Server-side validation: the browser form can be bypassed (curl), the API cannot. */
export function validatePhoneInput(
  input: unknown,
): { ok: true; value: PhoneInput } | { ok: false; errors: Record<string, string> } {
  const b = (input ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

  const brand = str(b.brand);
  const model = str(b.model);
  const color = str(b.color);
  const description = str(b.description);
  const imageUrl = str(b.imageUrl);
  const storageGb = Number(str(b.storageGb));
  const price = Number(str(b.price));
  const stock = Number(str(b.stock));
  const compareRaw = str(b.compareAtPrice);
  const compareAtPrice = compareRaw === "" ? null : Number(compareRaw);

  if (brand.length < 1 || brand.length > 50) errors.brand = "Brand is required (max 50 characters)";
  if (model.length < 1 || model.length > 80) errors.model = "Model is required (max 80 characters)";
  if (!/^[A-Za-zÀ-ÿ -]{1,30}$/.test(color)) errors.color = "Colour is required (letters only, max 30)";
  if (!Number.isInteger(storageGb) || storageGb < 1 || storageGb > 4096)
    errors.storageGb = "Storage must be a whole number of GB between 1 and 4096";
  if (str(b.price) === "" || !Number.isFinite(price) || price < 0 || price > 100_000)
    errors.price = "Price must be between 0 and 100000";
  if (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice > 100_000))
    errors.compareAtPrice = "Old price must be a number up to 100000";
  else if (compareAtPrice !== null && !errors.price && compareAtPrice <= price)
    errors.compareAtPrice = "Old price must be higher than the price (leave empty if not on sale)";
  if (str(b.stock) === "" || !Number.isInteger(stock) || stock < 0 || stock > 100_000)
    errors.stock = "Stock must be a whole number between 0 and 100000";
  if (description.length > 1000) errors.description = "Description is limited to 1000 characters";
  if (imageUrl) {
    try {
      const u = new URL(imageUrl);
      if (u.protocol !== "https:" || imageUrl.length > 500) throw new Error();
    } catch {
      errors.imageUrl = "Image URL must be a valid https:// address (max 500 characters)";
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const money = (n: number) => Math.round(n * 100) / 100;
  return {
    ok: true,
    value: {
      brand,
      model,
      color,
      storageGb,
      price: money(price),
      compareAtPrice: compareAtPrice === null ? null : money(compareAtPrice),
      stock,
      description,
      imageUrl: imageUrl || null,
    },
  };
}
