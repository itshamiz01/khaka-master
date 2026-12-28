import Image from "next/image";
import Link from "next/link";
import { whatsappUrl } from "@/lib/contact";
import { ArrowRight, BadgeCheck, Clock3, MapPin, Ruler, Scissors } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getPublishedCount, listDesigns } from "@/lib/queries";
import { DesignCard } from "@/components/design-card";
import { DataModeBanner } from "@/components/data-mode-banner";

export default async function HomePage() {
  const supabase = await createClient();
  const [trending, latest, premium, categories, designCount] = await Promise.all([
    listDesigns(supabase, { sort: "trending", perPage: 6 }),
    listDesigns(supabase, { sort: "new", perPage: 6 }),
    listDesigns(supabase, { perPage: 30 }),
    getCategories(supabase),
    getPublishedCount(supabase),
  ]);

  const occasions = categories.filter((c) => c.kind === "occasion");
  const garments = categories.filter((c) => c.kind === "garment").slice(0, 8);
  const premiumDesigns = premium.rows.filter((d) => d.is_premium).slice(0, 2);

  return (
    <>
      <DataModeBanner />

      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="container-page grid items-center gap-10 py-12 md:grid-cols-[1.05fr_.95fr] md:py-20">
          <div className="animate-fade-up">
            <p className="eyebrow">Hand embroidery atelier · {new Date().getFullYear()}</p>
            <h1 className="mt-4 text-[2.6rem] leading-[1.05] tracking-tight text-ink sm:text-6xl">
              Custom khaka &<br />
              <span className="italic text-gold-dark">zari handwork</span>,<br />
              made for your fabric.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-graphite">
              Choose a design from the catalogue, or send us a photo of what you have in mind. We
              draw the khaka, quote honestly, and finish the handwork — delivered anywhere in India.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/designs" className="btn-primary group">
                Explore designs
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link href="/request" className="btn-ghost">
                <Scissors className="h-4 w-4 text-gold-dark" aria-hidden />
                Send your own design
              </Link>
            </div>

            <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
              {[
                { label: "Designs in catalogue", value: `${designCount}` },
                { label: "Typical lead time", value: "7–21 days" },
                { label: "Advance to start", value: "50%" },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[11px] uppercase tracking-wider text-muted">{stat.label}</dt>
                  <dd className="mt-1 font-display text-2xl text-ink">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Editorial collage — real catalogue photography */}
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="relative grid grid-cols-2 gap-3">
              <div className="relative aspect-[3/4] overflow-hidden rounded-[1.75rem] border border-line/60 bg-[#F7F2E8] shadow-lift">
                <Image
                  src="/catalogue/brd-1001-lg.jpg"
                  alt="Bridal lehenga with gold zari hand embroidery"
                  fill
                  priority
                  sizes="(max-width: 768px) 45vw, 300px"
                  className="object-contain object-center p-1"
                />
              </div>
              <div className="relative mt-8 aspect-[3/4] overflow-hidden rounded-[1.75rem] shadow-lift">
                <Image
                  src="/catalogue/sar-1003-lg.jpg"
                  alt="Peacock motif saree pallu in gold zari"
                  fill
                  priority
                  sizes="(max-width: 768px) 45vw, 300px"
                  className="object-contain object-center p-1"
                />
              </div>
            </div>
            <div className="absolute -bottom-4 left-2 hidden items-center gap-2 rounded-full border border-line bg-pearl/95 px-4 py-2.5 text-xs shadow-soft backdrop-blur sm:flex">
              <BadgeCheck className="h-4 w-4 text-emerald" aria-hidden />
              Hand-drawn khaka · Finished by hand
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust strip ──────────────────────────────────────── */}
      <section className="border-y border-line bg-pearl/60">
        <div className="container-page grid grid-cols-2 gap-y-4 py-5 text-xs text-graphite sm:grid-cols-4">
          {[
            { icon: Scissors, text: "Hand-drawn khaka tracing" },
            { icon: Ruler, text: "Made to your measurements" },
            { icon: Clock3, text: "Quote within 24 hours" },
            { icon: MapPin, text: "Pan-India delivery" },
          ].map(({ icon: Icon, text }) => (
            <span key={text} className="inline-flex items-center gap-2">
              <Icon className="h-4 w-4 text-gold-dark" aria-hidden />
              {text}
            </span>
          ))}
        </div>
      </section>

      {/* ── The studio: custom services (Model B) ─────────────── */}
      <section className="container-page py-12">
        <div className="rounded-xl2 border border-line bg-pearl p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-[54ch]">
              <p className="eyebrow">The studio</p>
              <h2 className="mt-2 font-display text-2xl text-ink sm:text-3xl">
                Custom khaka work, priced in the open
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-graphite">
                Vector CAD khaka, hand-drawn khaka, micro-perforated master pinning and heavy butter or
                canvas paper — for boutiques, karigars and studios. Pick the garment, paper and pinning to
                see an estimate instantly.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/services" className="btn-primary text-xs">
                See the services
              </Link>
              <Link href="/calculator" className="btn-ghost text-xs">
                Rate calculator
              </Link>
            </div>
          </div>
          <p className="mt-4 max-w-[70ch] text-[11px] leading-relaxed text-muted">
            Two different purchases: a ready-made design above is one price (₹200–₹500) for the finished
            design and its complete khaka set. Custom studio work is priced per piece from the rate
            calculator and confirmed by written quotation.
          </p>
        </div>
      </section>

      {/* ── Collections ──────────────────────────────────────── */}
      <section className="container-page py-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Collections</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">Shop by occasion</h2>
          </div>
          <Link href="/designs" className="btn-quiet text-sm">
            View all <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <div className="mt-6 flex gap-2.5 overflow-x-auto pb-2 no-scrollbar">
          {occasions.map((occasion) => (
            <Link
              key={occasion.id}
              href={`/designs?occasion=${occasion.slug}`}
              className="shrink-0 rounded-full border border-line bg-pearl px-5 py-3 text-sm text-graphite transition-all hover:border-gold hover:text-ink"
            >
              {occasion.name_en}
            </Link>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {garments.map((garment) => (
            <Link
              key={garment.id}
              href={`/designs?garment=${garment.slug}`}
              className="rounded-xl border border-line/70 bg-pearl px-3 py-4 text-center text-xs text-graphite transition-all hover:-translate-y-0.5 hover:border-gold hover:shadow-soft"
            >
              {garment.name_en}
            </Link>
          ))}
        </div>
      </section>

      {/* ── Trending ─────────────────────────────────────────── */}
      <section className="container-page pb-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Most asked for</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">Trending designs</h2>
          </div>
          <Link href="/designs?sort=trending" className="btn-quiet text-sm">
            See all <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
          {trending.rows.map((design, i) => (
            <DesignCard key={design.id} design={design} priority={i < 3} />
          ))}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section className="mt-16 border-y border-line bg-sand/40 py-16">
        <div className="container-page">
          <p className="eyebrow">The process</p>
          <h2 className="mt-2 max-w-[20ch] text-3xl sm:text-4xl">From idea to handwork in three steps</h2>

          <ol className="mt-9 grid gap-6 sm:grid-cols-3">
            {[
              {
                n: "01",
                title: "Choose or send",
                body: "Pick a design from the catalogue, or upload a photo, sketch or screenshot of what you want.",
              },
              {
                n: "02",
                title: "Get a real quote",
                body: "We confirm fabric, size and deadline, then send a written quote with advance amount and delivery date.",
              },
              {
                n: "03",
                title: "Track till delivery",
                body: "Proof photos at every stage — khaka ready, work in progress, packed, shipped — until it reaches you.",
              },
            ].map((step) => (
              <li key={step.n} className="relative rounded-xl2 border border-line bg-pearl p-6 shadow-soft">
                <span className="font-display text-4xl text-gold-light">{step.n}</span>
                <h3 className="mt-2 text-xl">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-graphite">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Premium band ─────────────────────────────────────── */}
      {premiumDesigns.length > 0 && (
        <section className="container-page py-16">
          <div className="overflow-hidden rounded-[2rem] bg-ink text-ivory">
            <div className="grid items-center gap-8 p-8 sm:p-12 md:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-gold-light">The premium edit</p>
                <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">
                  Bridal work that takes <span className="italic text-gold-light">time</span>, not shortcuts.
                </h2>
                <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-ivory/70">
                  Dense zari, stone and dabka work on bridal lehengas and sherwanis. Longer lead
                  times, higher material cost — and the difference is visible from across the room.
                </p>
                <Link href="/designs?sort=price_desc" className="btn-gold mt-6">
                  View premium designs
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {premiumDesigns.map((design) => (
                  <div key={design.id} className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-line/60 bg-[#F7F2E8]">
                    <Image
                      src="/catalogue/shr-1007-lg.jpg"
                      alt={design.title}
                      fill
                      sizes="(max-width: 768px) 40vw, 220px"
                      className="object-contain object-center p-1"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── Latest ───────────────────────────────────────────── */}
      <section className="container-page pb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Just added</p>
            <h2 className="mt-2 text-3xl sm:text-4xl">Latest designs</h2>
          </div>
          <Link href="/designs?sort=new" className="btn-quiet text-sm">
            See all <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
          {latest.rows.map((design) => (
            <DesignCard key={design.id} design={design} />
          ))}
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────── */}
      <section className="container-page py-16">
        <div className="rounded-[2rem] border border-gold/30 bg-gold-wash/70 p-8 text-center sm:p-14">
          <p className="eyebrow">Have a photo in mind?</p>
          <h2 className="mx-auto mt-3 max-w-[26ch] text-3xl leading-tight sm:text-4xl">
            Send it across. We&apos;ll tell you exactly what it takes.
          </h2>
          <p className="mx-auto mt-4 max-w-[52ch] text-sm leading-relaxed text-graphite">
            A WhatsApp photo is enough to start. Share the fabric, the occasion and your deadline —
            we reply with a quote, not a sales pitch.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/request" className="btn-primary">
              Send a custom request
            </Link>
            {whatsappUrl() && (
              <a
                href={whatsappUrl()!}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost"
              >
                Chat on WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
