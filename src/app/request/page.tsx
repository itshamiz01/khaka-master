import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getDesignByCode, getRateCard } from "@/lib/queries";
import { getProfile } from "@/lib/auth";
import { RequestForm } from "./request-form";

export const metadata = {
  title: "Custom design request",
  description:
    "Send a photo, sketch or screenshot and tell us the fabric, size, budget and deadline. We reply with a written quote.",
};

export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<{
    design?: string;
    service?: string;
    garment?: string;
    paper?: string;
    pinning?: string;
    artwork?: string;
    qty?: string;
  }>;
}) {
  const sp = await searchParams;
  const [profile, supabase] = await Promise.all([getProfile(), createClient()]);
  const [categories, card] = await Promise.all([getCategories(supabase), getRateCard(supabase)]);

  // Two ways in: from a design page (buying the complete set) or from the
  // calculator (custom work, already itemised). Both arrive with their choices
  // attached so the customer never re-enters what they just picked.
  const design = sp.design ? await getDesignByCode(supabase, sp.design) : null;

  const garment = card.garments.find((g) => g.code === sp.garment) ?? null;
  const paper = card.papers.find((p) => p.code === sp.paper) ?? null;
  const pinning = card.pinning.find((p) => p.code === sp.pinning) ?? null;
  const artwork = sp.artwork === "1";
  const quantity = Math.min(500, Math.max(1, Number(sp.qty ?? 0) || 1));

  return (
    <div className="container-page py-10">
      <header className="max-w-2xl">
        <p className="eyebrow">Custom order</p>
        <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">
          Tell us what you want to make.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-graphite">
          Upload a reference — a photo, a sketch, a screenshot from a magazine — and describe the
          garment. Every request gets a written quote with advance amount and delivery date, usually
          within 24 hours.
        </p>
      </header>

      {profile ? (
        <RequestForm
          categories={categories.map((c) => ({ slug: c.slug, name: c.name_en, kind: c.kind }))}
          preset={
            design
              ? {
                  id: design.id,
                  code: design.code,
                  title: design.title,
                  pricePaise:
                    design.pricing_mode === "fixed" && design.fixed_price_paise
                      ? design.fixed_price_paise
                      : null,
                  patternCount: design.patterns_verified
                    ? (design.design_media ?? []).filter((m) => m.kind === "pattern").length
                    : 0,
                }
              : undefined
          }
          estimate={
            garment && paper && pinning
              ? {
                  garment: garment.code,
                  garmentLabel: garment.label_en,
                  paper: paper.code,
                  paperLabel: paper.label_en,
                  pinning: pinning.code,
                  pinningLabel: pinning.label_en,
                  artwork,
                  artworkLabel: artwork ? (card.artwork[0]?.label_en ?? "Custom artwork") : null,
                  quantity,
                  perPiecePaise:
                    garment.price_paise + paper.price_paise + pinning.price_paise +
                    (artwork ? (card.artwork[0]?.price_paise ?? 0) : 0),
                }
              : undefined
          }
          presetService={sp.service === "digital" || sp.service === "physical" ? sp.service : undefined}
          serviceSlug={sp.service === "digital" || sp.service === "physical" ? undefined : sp.service}
        />
      ) : (
        <div className="mt-8 max-w-xl rounded-xl2 border border-gold/30 bg-gold-wash/60 p-6 sm:p-8">
          <LockKeyhole className="h-5 w-5 text-gold-dark" aria-hidden />
          <h2 className="mt-3 text-2xl">Sign in to send this request</h2>
          <p className="mt-2 text-sm leading-relaxed text-graphite">
            We keep every request, quote and upload against your account so nothing gets lost in
            WhatsApp. It takes one minute and you can reuse your measurements next time.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/login?mode=signup&next=/request" className="btn-primary">
              Create account
            </Link>
            <Link href="/login?next=/request" className="btn-ghost">
              I already have one
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
