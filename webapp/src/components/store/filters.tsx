"use client";

import { Button, Checkbox, CheckboxGroup, Chip, Divider, Input, Slider, Switch } from "@nextui-org/react";
import { useMemo, useState } from "react";
import { SearchIcon } from "@/components/icons";
import { useUpdateParams } from "@/components/store/use-update-params";
import { COLOR_SWATCHES, formatPrice, type Facets, type PhoneFilters } from "@/lib/types";

const VISIBLE_BRANDS = 6;

function setMany(p: URLSearchParams, key: string, values: string[]) {
  p.delete(key);
  values.forEach((v) => p.append(key, v));
}

export function Filters({ facets, filters }: { facets: Facets; filters: PhoneFilters }) {
  const update = useUpdateParams();
  const [brandQuery, setBrandQuery] = useState("");
  const [showAllBrands, setShowAllBrands] = useState(false);

  const { min, max } = facets.priceRange;
  const priceValue: [number, number] = [filters.minPrice ?? min, filters.maxPrice ?? max];

  const brands = useMemo(() => {
    const list = facets.brands.filter((b) => b.name.toLowerCase().includes(brandQuery.toLowerCase()));
    return showAllBrands || brandQuery ? list : list.slice(0, VISIBLE_BRANDS);
  }, [facets.brands, brandQuery, showAllBrands]);

  // Active filters shown as removable chips, like "Apple ×  Price: €10 – €900 ×".
  const active: { key: string; label: string; remove: (p: URLSearchParams) => void }[] = [
    ...(filters.q ? [{ key: "q", label: `"${filters.q}"`, remove: (p: URLSearchParams) => p.delete("q") }] : []),
    ...filters.brands.map((b) => ({
      key: `b-${b}`,
      label: b,
      remove: (p: URLSearchParams) => setMany(p, "brand", filters.brands.filter((x) => x !== b)),
    })),
    ...filters.colors.map((c) => ({
      key: `c-${c}`,
      label: c,
      remove: (p: URLSearchParams) => setMany(p, "color", filters.colors.filter((x) => x !== c)),
    })),
    ...(filters.minPrice !== null || filters.maxPrice !== null
      ? [
          {
            key: "price",
            label: `Price: ${formatPrice(priceValue[0])} – ${formatPrice(priceValue[1])}`,
            remove: (p: URLSearchParams) => {
              p.delete("min");
              p.delete("max");
            },
          },
        ]
      : []),
    ...(filters.onSale ? [{ key: "sale", label: "On sale", remove: (p: URLSearchParams) => p.delete("sale") }] : []),
    ...(filters.inStock ? [{ key: "stock", label: "In stock", remove: (p: URLSearchParams) => p.delete("stock") }] : []),
  ];

  return (
    <aside className="flex flex-col gap-5" aria-label="Filters">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Filter</h2>
        {active.length > 0 && (
          <Button
            size="sm"
            variant="light"
            onPress={() =>
              update((p) => ["q", "brand", "color", "min", "max", "sale", "stock"].forEach((k) => p.delete(k)))
            }
          >
            Clear all
          </Button>
        )}
      </div>

      {active.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {active.map((a) => (
            <Chip key={a.key} size="sm" variant="flat" onClose={() => update(a.remove)}>
              {a.label}
            </Chip>
          ))}
        </div>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Brand</h3>
        <Input
          size="sm"
          aria-label="Search brands"
          placeholder="Search a brand"
          value={brandQuery}
          onValueChange={setBrandQuery}
          endContent={<SearchIcon className="h-4 w-4 text-default-400" />}
        />
        <CheckboxGroup
          aria-label="Brands"
          value={filters.brands}
          onValueChange={(values) => update((p) => setMany(p, "brand", values))}
        >
          {brands.map((b) => (
            <Checkbox key={b.name} value={b.name} size="sm">
              {b.name} <span className="text-tiny text-default-400">({b.count})</span>
            </Checkbox>
          ))}
        </CheckboxGroup>
        {!brandQuery && facets.brands.length > VISIBLE_BRANDS && (
          <button
            type="button"
            className="self-start text-small font-medium text-primary"
            onClick={() => setShowAllBrands((v) => !v)}
          >
            {showAllBrands ? "Less" : `More (${facets.brands.length - VISIBLE_BRANDS})`}
          </button>
        )}
      </section>

      <Divider />

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Colour</h3>
        <CheckboxGroup
          aria-label="Colours"
          value={filters.colors}
          onValueChange={(values) => update((p) => setMany(p, "color", values))}
        >
          {facets.colors.map((c) => (
            <Checkbox key={c.name} value={c.name} size="sm">
              <span className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-full border border-default-300"
                  style={{ background: COLOR_SWATCHES[c.name] ?? "#64748b" }}
                />
                {c.name} <span className="text-tiny text-default-400">({c.count})</span>
              </span>
            </Checkbox>
          ))}
        </CheckboxGroup>
      </section>

      <Divider />

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Price</h3>
        {max > min ? (
          <Slider
            // re-mount when the URL changes (e.g. "Clear all") so the handles follow
            key={`${filters.minPrice}-${filters.maxPrice}-${min}-${max}`}
            aria-label="Price range"
            size="sm"
            step={10}
            minValue={min}
            maxValue={max}
            defaultValue={priceValue}
            formatOptions={{ style: "currency", currency: "EUR", maximumFractionDigits: 0 }}
            showTooltip
            onChangeEnd={(v) => {
              const [lo, hi] = Array.isArray(v) ? v : [min, v];
              update((p) => {
                if (lo > min) p.set("min", String(lo));
                else p.delete("min");
                if (hi < max) p.set("max", String(hi));
                else p.delete("max");
              });
            }}
          />
        ) : (
          <p className="text-small text-default-500">Not enough products to filter by price.</p>
        )}
        <div className="flex justify-between text-tiny text-default-500">
          <span>{formatPrice(priceValue[0])}</span>
          <span>{formatPrice(priceValue[1])}</span>
        </div>
      </section>

      <Divider />

      <section className="flex flex-col gap-3">
        <Switch
          size="sm"
          isSelected={filters.onSale}
          onValueChange={(on) => update((p) => (on ? p.set("sale", "1") : p.delete("sale")))}
        >
          On sale only
        </Switch>
        <Switch
          size="sm"
          isSelected={filters.inStock}
          onValueChange={(on) => update((p) => (on ? p.set("stock", "1") : p.delete("stock")))}
        >
          In stock only
        </Switch>
      </section>
    </aside>
  );
}
