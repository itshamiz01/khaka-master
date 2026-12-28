import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCategories, listDesigns } from "@/lib/queries";
import { DesignCard } from "@/components/design-card";
import { DataModeBanner } from "@/components/data-mode-banner";
import type { Category } from "@/lib/types";

export const metadata = {
  title: "Design gallery",
  description:
    "Browse hand-drawn khaka and zari embroidery designs — bridal, floral, Arabic, Mughal, borders, sleeves and neck designs.",
};

type SearchParams = Promise<{
  q?: string;
  garment?: string;
  motif?: string;
  placement?: string;
  work?: string;
  occasion?: string;
  service?: string;
  pricing?: string;
  complexity?: string;
  sort?: string;
  page?: string;
}>;

function hrefWith(
  current: Record<string, string | undefined>,
  patch: Record<string, string | undefined>,
) {
  const params = new URLSearchParams();
  const merged = { ...current, ...patch, page: patch.page };
  for (const [key, value] of Object.entries(merged)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return `/designs${qs ? `?${qs}` : ""}`;
}

export default async function DesignsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const supabase = await createClient();

  const sort = (sp.sort as "new" | "trending" | "price_asc" | "price_desc") || "new";
  const page = Math.max(1, Number(sp.page || 1));

  const [categories, result] = await Promise.all([
    getCategories(supabase),
    listDesigns(supabase, {
      q: sp.q,
      garment: sp.garment,
      motif: sp.motif,
      placement: sp.placement,
      work: sp.work,
      occasion: sp.occasion,
      service: sp.service === "digital" || sp.service === "physical" ? sp.service : undefined,
      pricing: sp.pricing === "fixed" || sp.pricing === "quote" ? sp.pricing : undefined,
      complexity: sp.complexity,
      sort,
      page,
      perPage: 12,
    }),
  ]);

  const garments = categories.filter((c) => c.kind === "garment");
  const placements = categories.filter((c) => c.kind === "placement");
  const works = categories.filter((c) => c.kind === "work");
  const motifs = categories.filter((c) => c.kind === "motif");
  const occasions = categories.filter((c) => c.kind === "occasion");

  const activeFilters = [
    sp.garment && {
      key: "garment",
      label: garments.find((g) => g.slug === sp.garment)?.name_en ?? sp.garment,
    },
    sp.placement && {
      key: "placement",
      label: placements.find((g) => g.slug === sp.placement)?.name_en ?? sp.placement,
    },
    sp.work && { key: "work", label: works.find((g) => g.slug === sp.work)?.name_en ?? sp.work },
    sp.motif && { key: "motif", label: motifs.find((g) => g.slug === sp.motif)?.name_en ?? sp.motif },
    sp.occasion && {
      key: "occasion",
      label: occasions.find((g) => g.slug === sp.occasion)?.name_en ?? sp.occasion,
    },
    sp.service && {
      key: "service",
      label: sp.service === "digital" ? "Digital file" : "Physical work",
    },
    sp.pricing && {
      key: "pricing",
      label: sp.pricing === "fixed" ? "Fixed price" : "Quotation",
    },
  ].filter(Boolean) as { key: string; label: string }[];

  const totalPages = Math.max(1, Math.ceil(result.total / result.perPage));
  const current = sp as Record<string, string | undefined>;

  return (
    <>
      <DataModeBanner />
      <div className="container-page py-10">
        <header className="max-w-2xl">
          <p className="eyebrow">The catalogue</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">Every design, numbered and priced.</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-graphite">
            Each design carries a code — quote it on WhatsApp and the conversation starts with the
            right piece. Prices are indicative until we confirm fabric and size.
          </p>
        </header>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form action="/designs" className="relative w-full sm:max-w-sm">
            {Object.entries(current).map(([key, value]) =>
              value && !["q", "page"].includes(key) ? (
                <input key={key} type="hidden" name={key} value={value} />
              ) : null,
            )}
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              type="search"
              name="q"
              defaultValue={sp.q ?? ""}
              placeholder="Search design number, style, occasion…"
              aria-label="Search designs"
              className="field pl-10"
            />
          </form>

          <nav aria-label="Sort" className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            <SlidersHorizontal className="mr-1 hidden h-4 w-4 text-muted sm:block" aria-hidden />
            {[
              { key: "new", label: "Newest" },
              { key: "trending", label: "Trending" },
              { key: "price_asc", label: "Price ↑" },
              { key: "price_desc", label: "Price ↓" },
            ].map((option) => (
              <Link
                key={option.key}
                href={hrefWith(current, { sort: option.key })}
                aria-current={sort === option.key ? "true" : undefined}
                className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium transition-colors ${
                  sort === option.key ? "bg-ink text-ivory" : "text-graphite hover:bg-sand/70"
                }`}
              >
                {option.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-6 space-y-2.5">
          <FacetRow label="Garment" items={garments} paramKey="garment" current={current} />
          <FacetRow label="Placement" items={placements} paramKey="placement" current={current} />
          <FacetRow label="Work" items={works} paramKey="work" current={current} />
          <FacetRow label="Motif" items={motifs} paramKey="motif" current={current} />
          <ValueRow
            label="Service"
            paramKey="service"
            current={current}
            items={[
              { value: "digital", label: "Digital khaka" },
              { value: "physical", label: "Physical handwork" },
            ]}
          />
          <ValueRow
            label="Pricing"
            paramKey="pricing"
            current={current}
            items={[
              { value: "fixed", label: "Fixed price" },
              { value: "quote", label: "Quotation" },
            ]}
          />
        </div>

        {activeFilters.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">Filtered by</span>
            {activeFilters.map((filter) => (
              <Link
                key={filter.key}
                href={hrefWith(current, { [filter.key]: undefined })}
                className="chip chip-active"
              >
                {filter.label}
                <X className="h-3 w-3" aria-hidden />
              </Link>
            ))}
            <Link
              href="/designs"
              className="text-xs text-muted underline underline-offset-4 hover:text-ink"
            >
              Clear all
            </Link>
          </div>
        )}

        <p className="mt-8 text-xs text-muted" aria-live="polite">
          {result.total} {result.total === 1 ? "design" : "designs"}
          {sp.q ? ` for “${sp.q}”` : ""}
        </p>

        {result.rows.length === 0 ? (
          <div className="mt-6 rounded-xl2 border border-dashed border-line bg-pearl/60 px-6 py-16 text-center">
            <p className="font-display text-2xl">Nothing matches that yet.</p>
            <p className="mx-auto mt-2 max-w-[42ch] text-sm text-graphite">
              Try a wider filter — or send us the idea directly and we&apos;ll draw it from scratch.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/designs" className="btn-ghost">
                Clear filters
              </Link>
              <Link href="/request" className="btn-primary">
                Request a custom design
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
            {result.rows.map((design, index) => (
              <DesignCard key={design.id} design={design} priority={index < 4} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
            {page > 1 && (
              <Link
                href={hrefWith(current, { page: String(page - 1) })}
                className="btn-ghost px-4 py-2.5 text-xs"
              >
                Previous
              </Link>
            )}
            <span className="px-3 text-xs text-muted">
              Page {page} of {totalPages}
            </span>
            {page < totalPages && (
              <Link
                href={hrefWith(current, { page: String(page + 1) })}
                className="btn-ghost px-4 py-2.5 text-xs"
              >
                Next
              </Link>
            )}
          </nav>
        )}
      </div>
    </>
  );
}

function FacetRow({
  label,
  items,
  paramKey,
  current,
}: {
  label: string;
  items: Category[];
  paramKey: string;
  current: Record<string, string | undefined>;
}) {
  const active = current[paramKey];
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 shrink-0 text-[10px] uppercase tracking-[0.16em] text-muted">{label}</span>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {items.map((item) => (
          <Link
            key={item.id}
            href={
              active === item.slug
                ? hrefWith(current, { [paramKey]: undefined })
                : hrefWith(current, { [paramKey]: item.slug })
            }
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition-colors ${
              active === item.slug
                ? "border-ink bg-ink text-ivory"
                : "border-line bg-pearl text-graphite hover:border-gold hover:text-ink"
            }`}
          >
            {item.name_en}
          </Link>
        ))}
      </div>
    </div>
  );
}

function ValueRow({
  label,
  items,
  paramKey,
  current,
}: {
  label: string;
  items: { value: string; label: string }[];
  paramKey: string;
  current: Record<string, string | undefined>;
}) {
  const active = current[paramKey];
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 shrink-0 text-[10px] uppercase tracking-[0.16em] text-muted">{label}</span>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {items.map((item) => (
          <Link
            key={item.value}
            href={
              active === item.value
                ? hrefWith(current, { [paramKey]: undefined })
                : hrefWith(current, { [paramKey]: item.value })
            }
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition-colors ${
              active === item.value
                ? "border-gold bg-gold-wash text-gold-dark"
                : "border-line bg-pearl text-graphite hover:border-gold hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
