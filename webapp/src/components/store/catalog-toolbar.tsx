"use client";

import { Button, Pagination, Select, SelectItem } from "@nextui-org/react";
import { useUpdateParams } from "@/components/store/use-update-params";
import { SORT_KEYS, SORT_LABELS, type SortKey } from "@/lib/types";

/** Row of brand buttons above the grid (one click toggles that brand filter). */
export function BrandStrip({ brands, selected }: { brands: string[]; selected: string[] }) {
  const update = useUpdateParams();
  const toggle = (brand: string) =>
    update((p) => {
      const next = selected.includes(brand) ? selected.filter((b) => b !== brand) : [...selected, brand];
      p.delete("brand");
      next.forEach((b) => p.append("brand", b));
    });
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Quick brand filter">
      {brands.map((b) => {
        const on = selected.includes(b);
        return (
          <Button
            key={b}
            size="sm"
            radius="sm"
            variant={on ? "solid" : "bordered"}
            color={on ? "primary" : "default"}
            className="min-w-24 shrink-0 font-semibold uppercase tracking-wide"
            aria-pressed={on}
            onPress={() => toggle(b)}
          >
            {b}
          </Button>
        );
      })}
    </div>
  );
}

export function SortSelect({ value }: { value: SortKey }) {
  const update = useUpdateParams();
  return (
    <Select
      aria-label="Sort by"
      label="Sort by"
      labelPlacement="outside-left"
      size="sm"
      className="max-w-xs"
      classNames={{ label: "whitespace-nowrap", mainWrapper: "min-w-48" }}
      selectedKeys={[value]}
      disallowEmptySelection
      onSelectionChange={(keys) => {
        const key = Array.from(keys)[0] as SortKey;
        update((p) => (key === "relevant" ? p.delete("sort") : p.set("sort", key)));
      }}
    >
      {SORT_KEYS.map((k) => (
        <SelectItem key={k}>{SORT_LABELS[k]}</SelectItem>
      ))}
    </Select>
  );
}

export function ResultsPagination({ page, pageCount }: { page: number; pageCount: number }) {
  const update = useUpdateParams();
  if (pageCount <= 1) return null;
  return (
    <div className="flex justify-center pt-4">
      <Pagination
        total={pageCount}
        page={page}
        showControls
        onChange={(p) => update((params) => (p === 1 ? params.delete("page") : params.set("page", String(p))), { keepPage: true })}
      />
    </div>
  );
}
