import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Calculator, Check, Info, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getService, listServices } from "@/lib/queries";
import { unverifiedClaimCount, visibleFeatures } from "@/lib/services";
import { inr } from "@/lib/format";
import { whatsappUrl } from "@/lib/contact";
import { getProfile } from "@/lib/auth";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const service = await getService(supabase, slug);
  if (!service) return { title: "Service not found" };
  return {
    title: service.name_en,
    description: service.description_en ?? `${service.name_en} — Khaka Master studio service.`,
  };
}

export default async function ServicePage({ params }: { params: Params }) {
  const { slug } = await params;
  const supabase = await createClient();
  const [service, all, profile] = await Promise.all([
    getService(supabase, slug),
    listServices(supabase),
    getProfile(),
  ]);
  if (!service) notFound();

  const features = visibleFeatures(service);
  const hiddenClaims = unverifiedClaimCount(service);
  const isStaff = Boolean(profile && ["admin", "staff", "artisan"].includes(String(profile.role)));
  const others = all.filter((s) => s.slug !== service.slug);
  const whatsapp = whatsappUrl(`Hello Khaka Master — I'd like a quote for ${service.name_en}.`);

  return (
    <div className="container-page py-10">
      <Link href="/services" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> All services
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <p className="eyebrow">{service.category_en}</p>
          <h1 className="mt-2 font-display text-4xl leading-tight text-ink sm:text-[42px]">
            {service.name_en}
          </h1>
          {service.name_hi && (
            <p className="mt-1 text-base text-graphite" lang="hi">
              {service.name_hi}
            </p>
          )}
          {service.tagline_en && <p className="mt-4 text-[15px] text-gold-dark">{service.tagline_en}</p>}

          <p className="mt-5 max-w-[62ch] text-[15px] leading-relaxed text-graphite">
            {service.description_en}
          </p>
          {service.description_hi && (
            <p className="mt-3 max-w-[62ch] text-[14px] leading-relaxed text-muted" lang="hi">
              {service.description_hi}
            </p>
          )}

          {features.length > 0 && (
            <section className="mt-9">
              <h2 className="font-display text-2xl text-ink">What this includes</h2>
              <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {features.map((feature) => (
                  <li
                    key={feature.id}
                    className="flex gap-2.5 rounded-xl border border-line/70 bg-pearl px-3.5 py-3 text-[13px] leading-relaxed text-graphite"
                  >
                    <Check className="mt-[3px] h-3.5 w-3.5 shrink-0 text-emerald" aria-hidden />
                    <span>
                      {feature.label_en}
                      {feature.label_hi && (
                        <span className="block text-[11px] text-muted" lang="hi">
                          {feature.label_hi}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                <Info className="mt-[1px] h-3 w-3 shrink-0" aria-hidden />
                Capabilities show what the studio can do. The exact specification for your order is
                confirmed in writing before production.
              </p>
            </section>
          )}

          {isStaff && hiddenClaims > 0 && (
            <p className="mt-4 rounded-xl border border-gold/40 bg-gold-wash/60 px-4 py-3 text-[11px] leading-relaxed text-gold-dark">
              <strong>Admin:</strong> {hiddenClaims} specification{hiddenClaims === 1 ? "" : "s"} on this
              service {hiddenClaims === 1 ? "is" : "are"} hidden from customers until verified. Confirm them
              in <Link href="/admin/services" className="underline underline-offset-2">Services</Link> once the
              production process has been checked.
            </p>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl2 border border-line bg-pearl p-6">
            <p className="text-xs uppercase tracking-wider text-muted">Pricing</p>
            <p className="mt-1 font-display text-3xl text-ink">
              {service.starting_price_paise ? (
                <>From {inr(service.starting_price_paise)}</>
              ) : (
                <>Quoted per piece</>
              )}
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-graphite">
              Garment, paper grade, pinning and artwork are added per order. The calculator shows the
              estimate before you commit; the studio confirms the final price in a written quotation.
            </p>

            <div className="mt-5 space-y-2">
              <Link href={`/calculator?service=${service.slug}`} className="btn-primary w-full justify-center">
                <Calculator className="h-4 w-4" aria-hidden /> Estimate my price
              </Link>
              <Link href={`/request?service=${service.slug}`} className="btn-ghost w-full justify-center">
                Request a quote
              </Link>
              {whatsapp && (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-line px-4 py-2.5 text-xs text-graphite transition-colors hover:border-emerald hover:text-ink"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald" aria-hidden /> Ask on WhatsApp
                </a>
              )}
            </div>
          </div>

          {others.length > 0 && (
            <div className="mt-6">
              <p className="text-xs uppercase tracking-wider text-muted">Also at the studio</p>
              <ul className="mt-2 divide-y divide-line border-y border-line">
                {others.map((other) => (
                  <li key={other.id}>
                    <Link
                      href={`/services/${other.slug}`}
                      className="flex items-baseline justify-between gap-3 py-3 text-[13px] text-graphite hover:text-ink"
                    >
                      <span>{other.name_en}</span>
                      <span className="text-[11px] text-muted">{other.category_en}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
