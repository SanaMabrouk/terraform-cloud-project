"use client";

import { BreadcrumbItem, Breadcrumbs } from "@nextui-org/react";

/**
 * Breadcrumb trail. Must be a client component: NextUI's Breadcrumbs inspects its children,
 * which doesn't work when BreadcrumbItem elements are created by a Server Component
 * (they arrive as opaque references and render nothing). Pages pass plain data instead.
 */
export function Crumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <Breadcrumbs size="sm">
      {items.map((item) => (
        <BreadcrumbItem key={`${item.label}-${item.href ?? ""}`} href={item.href}>
          {item.label}
        </BreadcrumbItem>
      ))}
    </Breadcrumbs>
  );
}
