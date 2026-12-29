import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Clock3, Download, MessageCircle, Ruler, Scissors, Share2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDesignByCode, getRelated } from "@/lib/queries";
import { getProfile } from "@/lib/auth";
import { mediaUrl, patternsOf, photosOf } from "@/lib/media";
import { whatsappUrl } from "@/lib/contact";
import { inr, inrRange, leadTime, titleCase } from "@/lib/format";
import { SET_MESSAGE, khakaSetOf, setSizeLabel } from "@/lib/khaka";
import { DesignCard } from "@/components/design-card";
import { SaveButton } from "@/components/save-button";
import { ProductGallery, type GalleryItem } from "@/components/product-gallery";
import { PatternSlides } from "@/components/pattern-slides";
import { DataModeBanner } from "@/components/data-mode-banner";

type Params = Promise<{ code: string }>;

/**
 * generateMetadata and the page component both need the design. Without this,
 * the row is fetched twice on every request — measured with DEBUG_QUERIES=1.
 * React's cache() is per-request, so nothing is shared between visitors.
 */
const loadDesign = cache(async (code: string) => {
  const supabase = await createClient();
  return getDesignByCode(supabase, code);
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { code } = await params;
  const design = await loadDesign(code);
  if (!design) return { title: "Design not found" };

  const title = `${design.title} (${design.code})`;
  const description =
    design.description ??
    `${titleCase(design.work_type)} hand embroidery design for ${titleCase(design.garment_type)}. Delivered nationwide.`;

  return {
    title,
    description,
    openGraph: { title, description, type: "article" },
    alternates: { canonical: `/designs/${design.code}` },
  };
}

export default async function DesignPage({ params }: { params: Params }) {
  const { code } = await params;
  const design = await loadDesign(code);
  if (!design) notFound();

  const supabase = await createClient();
  const [related, profile] = await Promise.all([getRelated(supabase, design, 4), getProfile()]);
  // Photographs of the finished piece — cover first. Always shown whole.
  const photoItems: GalleryItem[] = photosOf(design).map((media) => ({
    id: media.id,
    src: mediaUrl(media.storage_path, "large"),
    alt: media.alt_text || `${design.title} — hand embroidery design ${design.code}`,
    label: media.label || design.title,
    note: media.note ?? design.description ?? null,
    badge: "FINISHED DESIGN",
    width: media.width,
    height: media.height,
  }));

  // One purchase = the whole set. `khakaSetOf` decides whether the drawings may be
  // shown at all: a design whose patterns the atelier has not verified shows the
  // offer, never a guess. A pattern from another design is worse than no pattern.
  const set = khakaSetOf(design);

  // The khaka patterns that belong to this design, in the atelier's own order.
  const allPatterns = patternsOf(design);
  const visiblePatterns = set.showPatterns ? allPatterns : [];
  const patternItems: GalleryItem[] = visiblePatterns.map((media, index) => ({
    id: media.id,
    src: mediaUrl(media.storage_path),
    alt: media.alt_text || `${design.title} — khaka pattern ${index + 1}, ${media.label ?? "sheet"}`,
    label: media.label,
    reference: media.reference,
    note: media.note,
    badge: `KHAAKA PATTERN ${String(index + 1).padStart(2, "0")}`,
    width: media.width,
    height: media.height,
  }));

  /**
   * One gallery, in reading order: the finished design first, then every sheet
   * that belongs to this listing — numbered, labelled and never borrowed from
   * another product. The dedicated section below repeats the set as a slideshow.
   */
  const galleryItems: GalleryItem[] = [...photoItems, ...patternItems];

  const setPricePaise =
    design.pricing_mode === "fixed" && design.fixed_price_paise ? design.fixed_price_paise : null;

  const isStaff = Boolean(profile && ["admin", "staff", "artisan"].includes(String(profile.role)));
  const shareHref = whatsappUrl(
    `${design.title} (${design.code}) — ${inrRange(design.price_min_paise, design.price_max_paise)} · Khaka Master`,
  );

  const saved = profile
    ? Boolean(
        (
          await supabase
            .from("favorites")
            .select("design_id")
            .eq("user_id", profile.id)
            .eq("design_id", design.id)
            .maybeSingle()
        ).data,
      )
    : false;

  const specs = [
    { label: "Design number", value: design.code },
    { label: "Garment", value: titleCase(design.garment_type) },
    { label: "Placement", value: titleCase(design.placement) },
    { label: "Motif style", value: titleCase(design.motif_style) },
    { label: "Work type", value: titleCase(design.work_type) },
    {
      label: "Size",
      value: design.size_inches
        ? `${design.size_inches} in${design.width_in && design.height_in ? ` (${design.width_in}×${design.height_in} in)` : ""}`
        : "Made to size",
    },
    { label: "Time required", value: leadTime(design.lead_time_days) },
  ];

  return (
    <div>
      <DataModeBanner />
      <div className="container-page py-8">
      <Link href="/designs" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> All designs
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
        {/* Gallery */}
        <div>
          <div className="relative">
            <ProductGallery items={galleryItems} title={design.title} />
            <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-ink/80 px-3 py-1.5 text-[11px] font-medium tracking-wider text-ivory backdrop-blur">
              {design.code}
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow">{titleCase(design.garment_type)} · {titleCase(design.placement)}</p>
          <h1 className="mt-2 text-3xl leading-tight sm:text-4xl">{design.title}</h1>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(design.service_scope === "digital" || design.service_scope === "both") && (
              <span className="rounded-full bg-emerald-light px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-emerald">
                Digital khaka
              </span>
            )}
            {(design.service_scope === "physical" || design.service_scope === "both") && (
              <span className="rounded-full bg-gold-wash px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-gold-dark">
                Physical handwork
              </span>
            )}
            {design.complexity && (
              <span className="rounded-full bg-sand/70 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-graphite">
                {titleCase(design.complexity)}
              </span>
            )}
          </div>

          {design.pricing_mode === "fixed" && design.fixed_price_paise ? (
            <>
              <div className="mt-4 flex items-end gap-3">
                <p className="font-display text-3xl text-ink">{inr(design.fixed_price_paise)}</p>
                <span className="pb-1 text-xs text-muted">complete set</span>
              </div>
              <p className="mt-2 text-[12px] font-medium tracking-wide text-emerald">
                One Price. Complete Khaka Set. All Associated Patterns Included.
              </p>
              <p className="mt-1 text-xs text-muted">
                One price for the finished design and every original khaka pattern needed to make it.
                Physical handwork, if you want it made, is quoted separately once we see the fabric.
              </p>
            </>
          ) : (
            <>
              <div className="mt-4 flex items-end gap-3">
                <p className="font-display text-3xl text-ink">
                  {inrRange(design.price_min_paise, design.price_max_paise)}
                </p>
                <span className="pb-1 text-xs text-muted">indicative</span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Quote required — fabric, size and work density change the price.
              </p>
            </>
          )}

          {design.description && (
            <p className="mt-5 text-[15px] leading-relaxed text-graphite">{design.description}</p>
          )}

          <div className="mt-6 flex flex-wrap gap-2.5">
            {design.service_scope !== "physical" && (
              <Link
                href={`/request?design=${design.code}&service=digital`}
                className="btn-primary flex-1 sm:flex-none"
              >
                <Download className="h-4 w-4" aria-hidden />
                {design.pricing_mode === "fixed" && design.fixed_price_paise
                  ? `Get the complete set — ${inr(design.fixed_price_paise)}`
                  : "Quote for the complete set"}
              </Link>
            )}
            {design.service_scope !== "digital" && (
              <Link
                href={`/request?design=${design.code}&service=physical`}
                className={
                  design.service_scope === "physical" ? "btn-primary flex-1 sm:flex-none" : "btn-ghost flex-1 sm:flex-none"
                }
              >
                <Scissors className="h-4 w-4" aria-hidden />
                Order physical work
              </Link>
            )}
            <a
              href={shareHref!}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
            >
              <MessageCircle className="h-4 w-4 text-emerald" aria-hidden />
              WhatsApp
            </a>
            <SaveButton designId={design.id} initiallySaved={saved} />
          </div>

          <section
            id="what-you-get"
            className="mt-8 rounded-xl2 border border-gold/30 bg-gold-wash/40 p-5"
            aria-labelledby="what-you-get-title"
          >
            <p className="eyebrow">What you&rsquo;ll get</p>
            <h2 id="what-you-get-title" className="mt-1.5 font-display text-xl text-ink">
              {set.showPatterns ? setSizeLabel(set.count) : "The complete khaka set"}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-graphite">{SET_MESSAGE}</p>

            <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-graphite">
              <li className="flex gap-2">
                <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-dark" />
                <span>
                  {set.state === "concept"
                    ? `${set.count} concept khaka drawings for this exact design — drawn to scale from its specification, and released as full-size production sheets once your set is confirmed.`
                    : set.showPatterns
                      ? `All ${set.count} original khaka patterns for this exact design, full size and to scale — no tracing or resizing needed.`
                      : "The complete set of original khaka patterns for this exact design, confirmed in writing with your quote."}
                </span>
              </li>
              <li className="flex gap-2">
                <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-dark" />
                <span>
                  {setPricePaise
                    ? `${inr(setPricePaise)} for the whole set — patterns are never sold separately.`
                    : "One quoted price for the whole set — patterns are never sold separately."}
                </span>
              </li>
              <li className="flex gap-2">
                <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gold-dark" />
                <span>
                  The drawings on this page are low-resolution previews. The full-size, print-ready
                  originals are released once your order is confirmed.
                </span>
              </li>
            </ul>

            {set.showPatterns && (
              <ol className="mt-4 space-y-1 border-t border-gold/25 pt-3 text-[12px] text-muted">
                {allPatterns.map((media, index) => (
                  <li key={media.id} className="flex items-baseline justify-between gap-3">
                    <span className="text-graphite">{media.label ?? `Pattern ${index + 1}`}</span>
                    <span className="shrink-0 font-mono text-[11px]">
                      {media.reference ?? `${design.code}-P${String(index + 1).padStart(2, "0")}`}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            {set.showPatterns && (
              <a
                href="#khaka-patterns"
                className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-graphite underline underline-offset-4 hover:text-ink"
              >
                See all {set.count} {set.count === 1 ? "pattern" : "patterns"} below
              </a>
            )}

            {set.state !== "ready" && (
              <p className="mt-4 border-t border-gold/25 pt-3 text-[12px] leading-relaxed text-gold-dark">
                {set.customerNote}
              </p>
            )}
          </section>

          <dl className="mt-8 divide-y divide-line border-y border-line">
            {specs.map((spec) => (
              <div key={spec.label} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-xs uppercase tracking-wider text-muted">{spec.label}</dt>
                <dd className="text-right text-sm text-ink">{spec.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl2 border border-line bg-pearl p-4">
              <Clock3 className="h-4 w-4 text-gold-dark" aria-hidden />
              <p className="mt-2 text-sm font-medium">Lead time</p>
              <p className="text-xs text-muted">
                {leadTime(design.lead_time_days)} after advance and design approval.
              </p>
            </div>
            <div className="rounded-xl2 border border-line bg-pearl p-4">
              <Ruler className="h-4 w-4 text-gold-dark" aria-hidden />
              <p className="mt-2 text-sm font-medium">Made to measure</p>
              <p className="text-xs text-muted">
                Send measurements or a measurement sheet with your request.
              </p>
            </div>
          </div>

          <p className="mt-5 flex items-center gap-2 text-xs text-muted">
            <Share2 className="h-3.5 w-3.5" aria-hidden />
            Share this page — the design number {design.code} is all we need to find it.
          </p>
        </div>
      </div>

      {patternItems.length > 0 ? (
        <PatternSlides
          patterns={patternItems}
          designCode={design.code}
          title={design.title}
          allowDownload={false}
          concept={set.state === "concept"}
        />
      ) : (
        <PatternsPending designCode={design.code} note={set.customerNote} />
      )}

      {!set.showPatterns && isStaff && (
        <p className="mt-8 rounded-xl2 border border-gold/40 bg-gold-wash/60 px-4 py-3 text-[11px] leading-relaxed text-gold-dark">
          <strong>Catalogue check — manual verification required.</strong>{" "}
          {allPatterns.length === 0
            ? `No khaka patterns are attached to ${design.code}.`
            : `${allPatterns.length} pattern ${allPatterns.length === 1 ? "file is" : "files are"} attached to ${design.code}, but the set has not been verified, so nothing is shown to customers.`}{" "}
          Attach the real drawings and tick <em>set verified</em> in{" "}
          <Link href={`/admin/designs/${design.code}`} className="underline underline-offset-2">
            the design editor
          </Link>{" "}
          before promoting it.
        </p>
      )}

      {related.length > 0 && (
        <section className="mt-20">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl sm:text-3xl">You may also like</h2>
            <Link href={`/designs?garment=${design.garment_type ?? ""}`} className="text-xs text-muted underline underline-offset-4 hover:text-ink">
              More {titleCase(design.garment_type)}
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4">
            {related.map((item) => (
              <DesignCard key={item.id} design={item} />
            ))}
          </div>
        </section>
      )}
      </div>
    </div>
  );
}

/**
 * Shown where the slides would be, for the designs whose pattern files are not
 * published. It says exactly what is missing and offers the pattern list in
 * writing — a blank space, or a borrowed drawing from another design, would both
 * be worse than saying so.
 */
function PatternsPending({ designCode, note }: { designCode: string; note: string }) {
  return (
    <section
      id="khaka-patterns"
      className="mt-10 scroll-mt-24 border-t border-line pt-8"
      aria-labelledby="khaka-pending-heading"
    >
      <div className="rounded-xl2 border border-gold/30 bg-gold-wash/40 p-5 sm:p-6">
        <p className="eyebrow">The khaka set</p>
        <h2 id="khaka-pending-heading" className="mt-1.5 font-display text-2xl leading-tight text-ink sm:text-3xl">
          The patterns for this design are not published yet
        </h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-graphite">{note}</p>
        <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
          We would rather show you nothing than show you a drawing that belongs to a different design.
          Ask for the pattern list for {designCode} and we will send it in writing before you pay anything.
        </p>
        <Link
          href={`/request?design=${designCode}&service=digital`}
          className="btn-primary mt-4 inline-flex"
        >
          Ask for the pattern list
        </Link>
      </div>
    </section>
  );
}
