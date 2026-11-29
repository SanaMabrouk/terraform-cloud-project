import NextLink from "next/link";

const LINKS = [
  { href: "/", label: "All phones" },
  { href: "/?sale=1", label: "Deals" },
  { href: "/?brand=Apple", label: "Apple" },
  { href: "/?brand=Samsung", label: "Samsung" },
  { href: "/?brand=Google", label: "Google" },
  { href: "/?stock=1&sort=price-asc", label: "Budget picks" },
  { href: "/?sort=newest", label: "New arrivals" },
];

/** Shortcut links: each one is simply a pre-filled catalog URL (shareable and bookmarkable). */
export function CategoryNav() {
  return (
    <nav aria-label="Categories" className="border-b border-default-200 bg-default-50">
      <ul className="mx-auto flex max-w-screen-xl gap-6 overflow-x-auto px-6 py-2.5 text-small font-medium">
        {LINKS.map((l) => (
          <li key={l.href} className="shrink-0">
            <NextLink href={l.href} className="text-default-600 hover:text-primary">
              {l.label}
            </NextLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
