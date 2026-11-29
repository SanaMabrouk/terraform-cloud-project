import { Card, CardBody } from "@nextui-org/react";
import { Crumbs } from "@/components/crumbs";
import { Filters } from "@/components/store/filters";
import { BrandStrip, ResultsPagination, SortSelect } from "@/components/store/catalog-toolbar";
import { ProductCard } from "@/components/store/product-card";
import { getFacets, listPhones, parseFilters } from "@/lib/phones";
import type { Facets, Phone } from "@/lib/types";

type Props = { searchParams: Record<string, string | string[] | undefined> };

export default async function CatalogPage({ searchParams }: Props) {
  const filters = parseFilters(searchParams);

  let result: { items: Phone[]; total: number; page: number; pageCount: number } | null = null;
  let facets: Facets | null = null;
  try {
    [result, facets] = await Promise.all([listPhones(filters), getFacets(filters)]);
  } catch (err) {
    // The page still renders (header, served-by bar) even if the database is down.
    console.error("[catalog] cannot load products:", (err as Error).message);
  }

  return (
    <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-6">
      <Crumbs items={[{ label: "Home", href: "/" }, { label: "Phones" }]} />

      {!result || !facets ? (
        <Card className="border border-danger-200 bg-danger-50/40">
          <CardBody className="text-danger">
            The catalog is unreachable right now (database unavailable). It will come back automatically.
          </CardBody>
        </Card>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
          <Filters facets={facets} filters={filters} />

          {/* min-w-0: lets this grid column shrink below its content's width, so the scrolling
              brand strip scrolls inside the column instead of pushing the grid off-screen */}
          <section className="flex min-w-0 flex-col gap-5" aria-label="Products">
            <div>
              <h1 className="text-2xl font-bold">Phones</h1>
              <p className="mt-1 text-small text-default-500">
                Find the phone that fits you: compare brands, colours and prices, and grab a deal.
              </p>
            </div>

            <BrandStrip brands={facets.brands.map((b) => b.name)} selected={filters.brands} />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-small">
                <strong>{result.total}</strong> {result.total === 1 ? "result" : "results"}
              </p>
              <SortSelect value={filters.sort} />
            </div>

            {result.items.length === 0 ? (
              <Card shadow="none" className="border border-default-200">
                <CardBody className="py-12 text-center text-default-500">
                  No phone matches these filters. Try removing one.
                </CardBody>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {result.items.map((p) => (
                  <ProductCard key={p.id} phone={p} />
                ))}
              </div>
            )}

            <ResultsPagination page={result.page} pageCount={result.pageCount} />
          </section>
        </div>
      )}
    </main>
  );
}
