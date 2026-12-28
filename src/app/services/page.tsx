import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Calculator, Check, Scissors } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { listServices } from "@/lib/queries";
import { visibleFeatures } from "@/lib/services";
import { inr } from "@/lib/format";
import { whatsappUrl } from "@/lib/contact";
import { DataModeBanner } from "@/components/data-mode-banner";

export const metadata: Metadata = {
  title: "Professional khaka & embroidery design services",
  description:
    "Vector CAD khaka, artisan hand-drawn khaka, micro-perforated master pinning and heavy butter or canvas paper — for studios, boutiques and karigars.",
};

export default async function ServicesPage() {
  const supabase = await createClient();
  const services = await listServices(supabase);
  const whatsapp = whatsappUrl("Hello Khaka Master — I would like a quotation for custom khaka work.");

  return (
    <div>
      <DataModeBanner />

      <section className="border-b border-line bg-gradient-to-b from-pearl to-ivory">
        <div className="container-page py-14 sm:py-20">
          <p className="eyebrow">The studio</p>
          <h1 className="mt-3 max-w-[22ch] font-display text-4xl leading-[1.08] text-ink sm:text-5xl">
            Professional khaka &amp; embroidery design services
          </h1>
          <p className="mt-4 max-w-[58ch] text-[15px] leading-relaxed text-graphite">
            From digital CAD precision to traditional handcrafted artistry — complete khaka solutions for
            your embroidery business. Drawn to measurement, priced in writing, delivered on time.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/calculator" className="btn-primary">
              <Calculator className="h-4 w-4" aria-hidden /> Price your khaka
            </Link>
            <Link href="/designs" className="btn-ghost">
              Buy a ready-made set
            </Link>
          </div>
          <p className="mt-4 max-w-[60ch] text-[12px] leading-relaxed text-muted">
            Two separate things, priced separately: a ready-made design page sells the finished design and
            its complete khaka set for one price between ₹200 and ₹500. Custom work below is priced per
            piece and confirmed by quotation.
          </p>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <div className="grid gap-6 sm:grid-cols-2">
          {services.map((service) => {
            const features = visibleFeatures(service).slice(0, 4);
            return (
              <article
                key={service.id}
                className="group flex flex-col rounded-xl2 border border-line bg-pearl p-6 transition-shadow hover:shadow-lift sm:p-7"
              >
                <p className="text-[11px] uppercase tracking-[0.14em] text-gold-dark">
                  {service.category_en}
                </p>
                <h2 className="mt-2 font-display text-2xl leading-tight text-ink">{service.name_en}</h2>
                {service.name_hi && (
                  <p className="mt-0.5 text-sm text-graphite" lang="hi">
                    {service.name_hi}
                  </p>
                )}

                <p className="mt-3 text-[13px] leading-relaxed text-graphite">{service.description_en}</p>

                {features.length > 0 && (
                  <ul className="mt-4 space-y-1.5">
                    {features.map((feature) => (
                      <li key={feature.id} className="flex gap-2 text-[12px] leading-relaxed text-graphite">
                        <Check className="mt-[3px] h-3 w-3 shrink-0 text-emerald" aria-hidden />
                        <span>{feature.label_en}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
                  <p className="text-sm text-ink">
                    {service.starting_price_paise
                      ? <>From <span className="font-medium">{inr(service.starting_price_paise)}</span></>
                      : <span className="text-muted">Quoted per piece</span>}
                  </p>
                  <div className="flex gap-2">
                    <Link
                      href={`/services/${service.slug}`}
                      className="rounded-full border border-line px-3 py-1.5 text-[12px] text-graphite transition-colors hover:border-gold hover:text-ink"
                    >
                      View details
                    </Link>
                    <Link
                      href={`/request?service=${service.slug}`}
                      className="rounded-full bg-ink px-3 py-1.5 text-[12px] font-medium text-ivory transition-opacity hover:opacity-90"
                    >
                      Request a quote
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 rounded-xl2 border border-gold/30 bg-gold-wash/40 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-[60ch]">
              <h2 className="font-display text-2xl text-ink">Not sure which you need?</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-graphite">
                Tell us the garment and the paper you work with. The calculator adds up the paper, pinning
                and artwork charges so you can see the number before anyone quotes you.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/calculator" className="btn-primary">
                Open the calculator <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                  <Scissors className="h-4 w-4 text-emerald" aria-hidden /> Ask on WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
