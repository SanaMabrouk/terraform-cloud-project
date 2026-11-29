/** Shared types and constants, safe to import from both server and browser code. */

export type Phone = {
  id: number;
  brand: string;
  model: string;
  storageGb: number;
  price: number;
  compareAtPrice: number | null; // "old price": when set and higher, the product is on sale
  color: string;
  stock: number;
  description: string;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PhoneInput = Omit<Phone, "id" | "createdAt" | "updatedAt">;

export const SORT_KEYS = ["relevant", "price-asc", "price-desc", "newest", "name"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const SORT_LABELS: Record<SortKey, string> = {
  relevant: "Most relevant",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  newest: "Newest",
  name: "Name (A to Z)",
};

export const PAGE_SIZE = 12;

export type PhoneFilters = {
  q: string;
  brands: string[];
  colors: string[];
  minPrice: number | null;
  maxPrice: number | null;
  onSale: boolean;
  inStock: boolean;
  sort: SortKey;
  page: number;
  ids: number[] | null;
};

export type Facets = {
  brands: { name: string; count: number }[];
  colors: { name: string; count: number }[];
  priceRange: { min: number; max: number };
};

export const COLOR_SWATCHES: Record<string, string> = {
  Black: "#1f2937",
  White: "#f3f4f6",
  Gray: "#9ca3af",
  Silver: "#cbd5e1",
  Titanium: "#8d8a85",
  Blue: "#3b82f6",
  Green: "#34d399",
  Purple: "#a78bfa",
  Pink: "#f9a8d4",
  Gold: "#d4af37",
  Red: "#ef4444",
  Yellow: "#facc15",
};

export const COLOR_OPTIONS = Object.keys(COLOR_SWATCHES);

export const isOnSale = (p: Pick<Phone, "price" | "compareAtPrice">) =>
  p.compareAtPrice !== null && p.compareAtPrice > p.price;

const euro = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
export const formatPrice = (n: number) => euro.format(n);
