"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { Lightbox, type GalleryItem } from "./product-gallery";
import { clampIndex, nearestIndex, wrapIndex } from "@/lib/slides";

/**
 * The khaka patterns, as slides.
 *
 * One drawing at a time, swipeable, with the counter, the atelier's own label and
 * the pattern reference under the sheet. A grid of small squares is how a
 * catalogue shows *skus*; a customer deciding whether to buy wants to look at the
 * drawing — so the pattern gets the whole width, the arrows move one at a time,
 * and tapping opens the same full-size viewer the photographs use.
 *
 * Nothing here is ever cropped: every sheet is fitted whole inside its slide.
 */
export function PatternSlides({
  patterns,
  designCode,
  title,
  allowDownload = false,
  concept = false,
}: {
  patterns: GalleryItem[];
  designCode: string;
  title: string;
  allowDownload?: boolean;
  /** True when these are spec-drawn concept sheets, not atelier-verified originals. */
  concept?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const count = patterns.length;

  const goTo = useCallback(
    (next: number) => {
      const target = clampIndex(next, count);
      setIndex(target);
      const track = trackRef.current;
      if (track) {
        // scroll-smooth on the track, but respect reduced-motion users.
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        track.scrollTo({ left: target * track.clientWidth, behavior: reduced ? "auto" : "smooth" });
      }
    },
    [count],
  );

  const step = useCallback((delta: number) => goTo(wrapIndex(index, delta, count)), [goTo, index, count]);

  // Keep the counter honest while the customer swipes the track themselves.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = nearestIndex(track.scrollLeft, track.clientWidth, count);
        setIndex((current) => (current === next ? current : next));
      });
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", onScroll);
    };
  }, [count]);

  if (count === 0) return null;

  const active = patterns[index] ?? patterns[0];
  const counter = `${Math.min(index + 1, count)} / ${count}`;

  return (
    <section
      id="khaka-patterns"
      className="mt-10 scroll-mt-24 border-t border-line pt-8"
      aria-labelledby="khaka-heading"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="eyebrow">Section B · the patterns</p>
          <h2 id="khaka-heading" className="mt-1.5 font-display text-2xl leading-tight sm:text-3xl">
            Complete Khaka Patterns Included
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-graphite">
            Explore all the original Khaka patterns required to recreate this finished design —{" "}
            {title} ({designCode}). Swipe, or use the arrows, to see the whole set.
          </p>
          {concept && (
            <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-gold/50 bg-gold-wash/60 px-3 py-1 text-[11px] font-medium text-gold-dark">
              Concept sheets — drawn from this design&rsquo;s specification, awaiting atelier verification
            </p>
          )}
        </div>
        <span className="rounded-full border border-line bg-pearl px-3 py-1.5 text-[11px] text-muted">
          {count} {count === 1 ? "khaka" : "khakas"} in this set
        </span>
      </div>

      <div className="relative mt-5">
        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-[1.5rem] border border-line bg-[#F7F2E8] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-roledescription="carousel"
          aria-label={`Khaka patterns for ${title}`}
        >
          {patterns.map((pattern, position) => (
            <figure
              key={pattern.id}
              className="w-full shrink-0 snap-center"
              data-slide={position + 1}
              data-pattern={pattern.reference ?? pattern.id}
            >
              <button
                type="button"
                onClick={() => {
                  setIndex(position);
                  setOpen(true);
                }}
                className="group block w-full cursor-zoom-in"
                aria-label={`Open pattern ${position + 1} of ${count} full size`}
              >
                <span className="relative block h-[300px] w-full sm:h-[400px] lg:h-[460px]">
                  <Image
                    src={pattern.src}
                    alt={pattern.alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 820px"
                    priority={position === 0}
                    className="object-contain object-center p-4 transition-transform duration-300 group-hover:scale-[1.015]"
                  />
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-2.5 py-1.5 text-[11px] font-medium text-ivory backdrop-blur">
                    <Maximize2 className="h-3 w-3" aria-hidden /> Full size
                  </span>
                </span>
              </button>
              <figcaption className="flex items-baseline justify-between gap-3 border-t border-line/70 bg-pearl/70 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-ink">
                    {pattern.label || `Pattern ${position + 1}`}
                  </span>
                  {pattern.note && (
                    <span className="mt-0.5 block truncate text-[11px] text-muted">{pattern.note}</span>
                  )}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-muted">
                  {pattern.reference ?? `${designCode}-P${String(position + 1).padStart(2, "0")}`}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>

        {count > 1 && (
          <>
            <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-ivory/90 px-2.5 py-1 text-[11px] font-medium tabular-nums text-graphite shadow-sm">
              {counter}
            </span>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous pattern"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full border border-line bg-ivory/95 p-2.5 text-graphite shadow-soft transition-colors hover:bg-ivory hover:text-ink sm:left-3"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next pattern"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-line bg-ivory/95 p-2.5 text-graphite shadow-soft transition-colors hover:bg-ivory hover:text-ink sm:right-3"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="All patterns in this set">
          {patterns.map((pattern, position) => (
            <li key={pattern.id} className="shrink-0">
              <button
                type="button"
                onClick={() => goTo(position)}
                aria-label={pattern.label || `Pattern ${position + 1}`}
                aria-current={position === index ? "true" : undefined}
                className={`relative block h-16 w-14 overflow-hidden rounded-lg border bg-[#F7F2E8] transition-colors sm:h-20 sm:w-16 ${
                  position === index ? "border-gold ring-1 ring-gold/40" : "border-line hover:border-graphite/40"
                }`}
              >
                <Image src={pattern.src} alt="" fill sizes="64px" className="object-contain p-0.5" />
                <span className="absolute bottom-0 left-0 rounded-tr bg-ivory/90 px-1 text-[9px] font-medium tabular-nums text-graphite">
                  {position + 1}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] leading-relaxed text-muted">
        <p className="max-w-xl">
          {active?.label ? `${active.label} — ` : ""}each sheet is shown whole, drawn to scale for {designCode}.
          These are low-resolution previews; the print-ready originals are released once your order is confirmed.
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 font-medium text-graphite underline underline-offset-4 hover:text-ink"
        >
          <Maximize2 className="h-3 w-3" aria-hidden /> Open pattern {index + 1} full size
        </button>
      </div>

      {open && (
        <Lightbox
          items={patterns}
          index={index}
          onIndex={(next) => setIndex(clampIndex(next, count))}
          onClose={() => setOpen(false)}
          allowDownload={allowDownload}
        />
      )}
    </section>
  );
}
