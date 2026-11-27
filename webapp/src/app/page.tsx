import { Card, CardBody, Chip, Navbar, NavbarBrand, NavbarContent } from "@nextui-org/react";
import { PhoneCard } from "@/components/phone-card";
import { PhoneForm } from "@/components/phone-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { getInstanceInfo } from "@/lib/instance";
import { listPhones, type Phone } from "@/lib/phones";

// CRITICAL for the load-balancing demo: render on EVERY request, on the instance that
// receives it. Without this, Next.js would pre-render the page once at build time and
// every instance would show the same (build machine) hostname and a frozen phone list.
export const dynamic = "force-dynamic";

export default async function Home() {
  const instance = await getInstanceInfo();

  let phones: Phone[] = [];
  let dbError: string | null = null;
  try {
    phones = await listPhones();
  } catch (err) {
    // The page still renders (hostname is visible) even if the database is down.
    console.error("[page] cannot load phones:", (err as Error).message);
    dbError = "The database is unreachable right now. The list will come back automatically.";
  }

  return (
    <>
      <Navbar isBordered maxWidth="xl">
        <NavbarBrand>
          <span className="text-xl font-bold">📱 Phone Catalog</span>
        </NavbarBrand>
        <NavbarContent justify="end">
          <ThemeToggle />
        </NavbarContent>
      </Navbar>

      <main className="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-8">
        {/* Which server answered: refresh the page behind the ALB to watch this change. */}
        <Card shadow="sm" className="border border-primary-200 bg-primary-50/40">
          <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-small text-default-500">Served by host</p>
              <p className="font-mono text-2xl font-bold" data-testid="hostname">
                {instance.hostname}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Chip variant="flat" color="primary">
                Instance: {instance.instanceId ?? "local"}
              </Chip>
              <Chip variant="flat" color="secondary">
                AZ: {instance.availabilityZone ?? "n/a"}
              </Chip>
            </div>
          </CardBody>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
          <aside>
            <PhoneForm />
          </aside>

          <section className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">
              Catalog <span className="text-default-400">({phones.length})</span>
            </h2>
            {dbError ? (
              <Card className="border border-danger-200 bg-danger-50/40">
                <CardBody className="text-danger">{dbError}</CardBody>
              </Card>
            ) : phones.length === 0 ? (
              <p className="text-default-500">No phones yet: add the first one.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {phones.map((p) => (
                  <PhoneCard key={p.id} phone={p} />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
