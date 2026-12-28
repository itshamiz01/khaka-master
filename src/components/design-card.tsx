import Image from "next/image";
import Link from "next/link";
import { Clock, Sparkles } from "lucide-react";
import type { Design } from "@/lib/types";
import { coverOf, mediaUrl, placeholderTint } from "@/lib/media";
import { inr, inrRange, leadTime } from "@/lib/format";
import { khakaSetOf, setSizeLabel } from "@/lib/khaka";

export function DesignCard({ design, priority = false }: { design: Design; priority?: boolean }) {
  const cover = coverOf(design);
  const href = `/designs/${design.code}`;
  const set = khakaSetOf(design);

  return (
    <article className="group relative animate-fade-up">
      <Link href={href} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl2 border border-line/60 bg-[#F7F2E8]">
          {cover ? (
            <Image
              src={mediaUrl(cover.storage_path)}
              alt={cover.alt_text || `${design.title} — hand embroidery design ${design.code}`}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px"
              priority={priority}
              className="object-contain object-center p-1 transition-opacity duration-500 group-hover:opacity-95"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${placeholderTint(
                design.code,
              )}`}
            >
              <span className="font-display text-4xl text-ink/25">क</span>
              <span className="mt-3 text-[10px] uppercase tracking-[0.2em] text-ink/40">
                Photo coming soon
              </span>
            </div>
          )}

          <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
            <span className="rounded-full bg-ink/80 px-2.5 py-1 text-[10px] font-medium tracking-wider text-ivory backdrop-blur">
              {design.code}
            </span>
            <span className="flex flex-col items-end gap-1.5">
              {design.is_premium && (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2 py-1 text-[10px] font-medium text-white">
                  <Sparkles className="h-3 w-3" aria-hidden /> Premium
                </span>
              )}
              {design.is_trending && !design.is_premium && (
                <span className="rounded-full bg-emerald px-2 py-1 text-[10px] font-medium text-white">
                  Trending
                </span>
              )}
            </span>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink/55 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
        </div>

        <div className="mt-3 space-y-1">
          <h3 className="font-display text-lg leading-tight text-ink">{design.title}</h3>
          {design.pricing_mode === "fixed" && design.fixed_price_paise ? (
            <p className="text-sm font-medium text-graphite">
              {inr(design.fixed_price_paise)}
              <span className="ml-1 text-[10px] font-normal uppercase tracking-wide text-emerald">
                complete set
              </span>
            </p>
          ) : (
            <p className="text-sm font-medium text-graphite">
              {inrRange(design.price_min_paise, design.price_max_paise)}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {leadTime(design.lead_time_days)}
            {design.work_type && <span className="text-line">•</span>}
            {design.work_type && <span className="capitalize">{design.work_type} work</span>}
          </p>
          {set.showPatterns && <p className="text-[11px] text-gold-dark">{setSizeLabel(set.count)}</p>}
        </div>
      </Link>
    </article>
  );
}

export function DesignCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-[4/5] rounded-xl2" />
      <div className="skeleton mt-3 h-4 w-3/4 rounded" />
      <div className="skeleton mt-2 h-3 w-1/2 rounded" />
    </div>
  );
}
