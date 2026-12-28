import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Clock3, Download, MessageCircle, Ruler, Scissors, Share2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDesignByCode, getRelated } from "@/lib/queries";
import { getProfile } from "@/lib/auth";
import { coverOf, mediaUrl } from "@/lib/media";
import { inr, inrRange, leadTime, titleCase } from "@/lib/format";
import { DesignCard } from "@/components/design-card";
import { SaveButton } from "@/components/save-button";
import { DataModeBanner } from "@/components/data-mode-banner";

type Params = Promise<{ code: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { code } = await params;
  const supabase = await createClient();
  const design = await getDesignByCode(supabase, code);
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
  const supabase = await createClient();
  const design = await getDesignByCode(supabase, code);
  if (!design) notFound();

  const [related, profile] = await Promise.all([getRelated(supabase, design, 4), getProfile()]);
  const cover = coverOf(design);
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "910000000000";
  const shareText = encodeURIComponent(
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
          <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-sand shadow-soft">
            {cover ? (
              <Image
                src={mediaUrl(cover.storage_path, "large")}
                alt={cover.alt_text || `${design.title} hand embroidery detail`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 620px"
                className="object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center bg-gradient-to-br from-gold-wash to-sand">
                <div className="text-center">
                  <span className="font-display text-6xl text-ink/20">क</span>
                  <p className="mt-2 text-xs uppercase tracking-[0.2em] text-ink/40">
                    Photography coming soon
                  </p>
                </div>
              </div>
            )}
            <span className="absolute left-4 top-4 rounded-full bg-ink/80 px-3 py-1.5 text-[11px] font-medium tracking-wider text-ivory backdrop-blur">
              {design.code}
            </span>
          </div>

          {design.design_media && design.design_media.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
              {design.design_media.map((media) => (
                <div key={media.id} className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg">
                  <Image src={mediaUrl(media.storage_path)} alt="" fill sizes="64px" className="object-cover" />
                </div>
              ))}
            </div>
          )}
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
                <span className="pb-1 text-xs text-muted">
                  {design.service_scope === "digital" ? "digital file" : "from"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">
                Fixed price for the design file. Physical handwork is quoted separately once we see the
                fabric.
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
                  ? `Buy digital — ${inr(design.fixed_price_paise)}`
                  : "Quote for the file"}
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
              href={`https://wa.me/${whatsapp}?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
            >
              <MessageCircle className="h-4 w-4 text-emerald" aria-hidden />
              WhatsApp
            </a>
            <SaveButton designId={design.id} initiallySaved={saved} />
          </div>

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
