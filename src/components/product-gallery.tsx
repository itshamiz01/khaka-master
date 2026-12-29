"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { mediaAspect } from "@/lib/media";

export type GalleryItem = {
  id: string;
  src: string;
  alt: string;
  label?: string | null;
  reference?: string | null;
  note?: string | null;
  /** "FINISHED DESIGN", "KHAAKA PATTERN 01" … shown on the stage and the thumb. */
  badge?: string | null;
  /** width/height of the source file, when known — decides how much room a khaka needs. */
  width?: number | null;
  height?: number | null;
};

/* ── shared lightbox ───────────────────────────────────────────────────── */

export function Lightbox({
  items,
  index,
  onIndex,
  onClose,
  allowDownload,
}: {
  items: GalleryItem[];
  index: number;
  onIndex: (next: number) => void;
  onClose: () => void;
  allowDownload: boolean;
}) {
  const [zoomed, setZoomed] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const active = items[index];
  const multiple = items.length > 1;

  const step = useCallback(
    (delta: number) => {
      onIndex((index + delta + items.length) % items.length);
      setZoomed(false);
    },
    [index, items.length, onIndex],
  );

  useEffect(() => {
    setZoomed(false);
  }, [index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, step]);

  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-ink/95 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${active.label || active.alt} — image viewer`}
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-ivory sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium">
            {active.badge && (
              <span className="mr-2 rounded bg-gold/25 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-ivory">
                {active.badge}
              </span>
            )}
            {active.label || active.alt}
            {active.reference && (
              <span className="ml-2 rounded bg-ivory/10 px-1.5 py-0.5 text-[10px] tracking-wider text-ivory/80">
                {active.reference}
              </span>
            )}
          </p>
          <p className="text-[10px] uppercase tracking-[0.16em] text-ivory/50">
            {index + 1} / {items.length}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* The full-size view never crops: the whole khaka, edge to edge. */}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setZoomed((value) => !value);
            }}
            className="rounded-full border border-ivory/25 p-2 text-ivory transition-colors hover:bg-ivory/10"
            aria-label={zoomed ? "Fit to screen" : "Zoom to full size"}
          >
            {zoomed ? <ZoomOut className="h-4 w-4" aria-hidden /> : <ZoomIn className="h-4 w-4" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-ivory/25 p-2 text-ivory transition-colors hover:bg-ivory/10"
            aria-label="Close image viewer"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div
        className={`relative flex flex-1 items-center justify-center px-2 pb-2 ${
          zoomed ? "overflow-auto" : "overflow-hidden"
        }`}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => {
          const point = event.touches[0];
          touchStart.current = point ? { x: point.clientX, y: point.clientY } : null;
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          const point = event.changedTouches[0];
          touchStart.current = null;
          if (!start || !point || !multiple || zoomed) return;
          const dx = point.clientX - start.x;
          const dy = point.clientY - start.y;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
          step(dx < 0 ? 1 : -1);
        }}
      >
        {multiple && !zoomed && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous image"
              className="absolute left-2 z-10 rounded-full border border-ivory/25 bg-ink/60 p-2 text-ivory backdrop-blur transition-colors hover:bg-ivory/15 sm:left-4"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next image"
              className="absolute right-2 z-10 rounded-full border border-ivory/25 bg-ink/60 p-2 text-ivory backdrop-blur transition-colors hover:bg-ivory/15 sm:right-4"
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </>
        )}

        {zoomed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={active.src}
            alt={active.alt}
            className="max-w-none select-none"
            style={{ width: "auto", height: "auto" }}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={active.src}
            alt={active.alt}
            className="max-h-[78vh] w-auto max-w-full select-none rounded-lg object-contain"
          />
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 pb-4 text-[11px] text-ivory/60 sm:px-6">
        <p className="truncate">{active.note || ""}</p>
        {allowDownload && (
          <a
            href={active.src}
            download
            className="shrink-0 rounded-full border border-ivory/25 px-3 py-1.5 text-ivory transition-colors hover:bg-ivory/10"
          >
            Download
          </a>
        )}
      </div>
    </div>
  );
}

/* ── A. product gallery ────────────────────────────────────────────────── */

/**
 * The product gallery: one big, uncropped photograph and a thumbnail rail.
 *
 * `object-contain` on a neutral ground is deliberate. A 4:5 studio shot and a
 * square flat-lay must both be shown whole — the container may change shape, the
 * photograph may not. Cropping here is what made blouses look cut in half.
 */
export function ProductGallery({ items, title }: { items: GalleryItem[]; title: string }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const current = items[active];

  if (!current) {
    return (
      <div className="grid aspect-[4/5] place-items-center rounded-[1.75rem] border border-line/70 bg-gradient-to-br from-gold-wash to-sand">
        <div className="px-6 text-center">
          <span className="font-display text-6xl text-ink/20">क</span>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-ink/40">Photography coming soon</p>
          <p className="mt-2 text-[11px] leading-relaxed text-ink/40">
            The khaka for this design is drawn and ready. Ask us on WhatsApp for a photo of the sheet.
          </p>
        </div>
      </div>
    );
  }

  // The frame follows the photograph, not the other way round: a 21:9 border
  // strip and a 4:5 garment shot both get the room they need, and neither is
  // ever cropped to fit a shape the layout picked first.
  const frame = {
    portrait: "aspect-[4/5]",
    square: "aspect-square",
    landscape: "aspect-[3/2]",
    wide: "aspect-[21/9]",
  }[mediaAspect(current)];

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group relative block w-full overflow-hidden rounded-[1.75rem] border border-line/70 bg-[#F7F2E8] shadow-soft ${frame}`}
        aria-label={`View ${title} full size`}
        data-hero
      >
        <Image
          src={current.src}
          alt={current.alt}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 620px"
          className="object-contain object-center p-1 transition-opacity duration-300 group-hover:opacity-95"
        />
        {current.badge && (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-ivory/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink shadow-sm backdrop-blur">
            {current.badge}
          </span>
        )}
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1.5 text-[11px] font-medium text-ivory backdrop-blur transition-colors group-hover:bg-ink">
          <Maximize2 className="h-3 w-3" aria-hidden />
          View full size
        </span>
      </button>

      {items.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="More views of this design">
          {items.map((item, index) => (
            <li key={item.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={item.label || item.alt}
                aria-pressed={index === active}
                className={`relative block h-16 w-14 overflow-hidden rounded-lg border bg-[#F7F2E8] transition-colors sm:h-20 sm:w-16 ${
                  index === active ? "border-gold ring-1 ring-gold/40" : "border-line hover:border-graphite/40"
                }`}
              >
                <Image src={item.src} alt="" fill sizes="64px" className="object-contain p-0.5" />
                {item.badge && item.badge.startsWith("KHAAKA") && (
                  <span className="pointer-events-none absolute bottom-0 left-0 right-0 bg-ink/70 py-[1px] text-center text-[8px] font-semibold uppercase tracking-wider text-ivory">
                    {item.badge.replace("KHAAKA PATTERN ", "P")}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <Lightbox
          items={items}
          index={active}
          onIndex={setActive}
          onClose={() => setOpen(false)}
          allowDownload={false}
        />
      )}
    </div>
  );
}

/* ── B. the patterns ───────────────────────────────────────────────────────
 * The pattern set is presented as slides (src/components/pattern-slides.tsx),
 * which reuses the Lightbox below. The old grid of small squares lived here; it
 * showed the set but never let anyone actually look at a drawing.
 */
