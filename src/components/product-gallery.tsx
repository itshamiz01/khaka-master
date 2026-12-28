"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Download, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";

export type GalleryItem = {
  id: string;
  src: string;
  alt: string;
  label?: string | null;
  reference?: string | null;
  note?: string | null;
};

/* ── shared lightbox ───────────────────────────────────────────────────── */

function Lightbox({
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
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-ivory/25 p-2 text-ivory transition-colors hover:bg-ivory/10"
          aria-label="Close image viewer"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden px-2 pb-2"
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => {
          const point = event.touches[0];
          touchStart.current = point ? { x: point.clientX, y: point.clientY } : null;
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          const point = event.changedTouches[0];
          touchStart.current = null;
          if (!start || !point || !multiple) return;
          const dx = point.clientX - start.x;
          const dy = point.clientY - start.y;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
          step(dx < 0 ? 1 : -1);
        }}
      >
        {multiple && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous image"
              className="absolute left-1 z-10 rounded-full border border-ivory/25 bg-ink/60 p-2.5 text-ivory transition-colors hover:bg-ivory hover:text-ink sm:left-4"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next image"
              className="absolute right-1 z-10 rounded-full border border-ivory/25 bg-ink/60 p-2.5 text-ivory transition-colors hover:bg-ivory hover:text-ink sm:right-4"
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </>
        )}

        <div className="flex h-full w-full items-center justify-center overflow-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active.src}
            alt={active.alt}
            onClick={() => setZoomed((value) => !value)}
            className={`max-h-[72vh] w-auto max-w-full select-none rounded-lg object-contain transition-transform duration-300 ${
              zoomed ? "scale-[1.9] cursor-zoom-out" : "cursor-zoom-in"
            }`}
          />
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-3 border-t border-ivory/15 px-4 py-3 text-ivory sm:px-6"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-ivory/70">{active.note || ""}</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomed((value) => !value)}
            className="rounded-full border border-ivory/25 p-2 transition-colors hover:bg-ivory/10"
            aria-label={zoomed ? "Zoom out" : "Zoom in"}
          >
            {zoomed ? <ZoomOut className="h-4 w-4" aria-hidden /> : <ZoomIn className="h-4 w-4" aria-hidden />}
          </button>
          {allowDownload && (
            <a
              href={active.src}
              download
              onClick={(event) => event.stopPropagation()}
              className="inline-flex items-center gap-1.5 rounded-full border border-ivory/25 px-3 py-2 text-[11px] transition-colors hover:bg-ivory/10"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Download
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── A. hero ───────────────────────────────────────────────────────────── */

export function ProductHero({ item, title }: { item: GalleryItem | null; title: string }) {
  const [open, setOpen] = useState(false);

  if (!item) {
    return (
      <div className="grid aspect-[4/5] place-items-center rounded-[1.75rem] bg-gradient-to-br from-gold-wash to-sand">
        <div className="text-center">
          <span className="font-display text-6xl text-ink/20">क</span>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-ink/40">Photography coming soon</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative block aspect-[4/5] w-full overflow-hidden rounded-[1.75rem] bg-sand shadow-soft"
        aria-label={`View ${title} full size`}
        data-hero
      >
        <Image
          src={item.src}
          alt={item.alt}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 620px"
          className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
        />
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1.5 text-[11px] font-medium text-ivory backdrop-blur transition-colors group-hover:bg-ink">
          <Maximize2 className="h-3 w-3" aria-hidden />
          View full size
        </span>
      </button>

      {open && (
        <Lightbox items={[item]} index={0} onIndex={() => undefined} onClose={() => setOpen(false)} allowDownload={false} />
      )}
    </>
  );
}

/* ── B + C. patterns ───────────────────────────────────────────────────── */

export function PatternShowcase({
  patterns,
  title,
  allowDownload = false,
}: {
  patterns: GalleryItem[];
  title: string;
  allowDownload?: boolean;
}) {
  const [index, setIndex] = useState<number | null>(null);

  if (patterns.length === 0) return null;

  return (
    <section className="mt-12 border-t border-line pt-8" aria-labelledby="patterns-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="eyebrow">Section by section</p>
          <h2 id="patterns-heading" className="mt-1.5 font-display text-2xl leading-tight sm:text-3xl">
            Design patterns used in this product
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-graphite">
            Every individual khaka and embroidery element in {title}. Tap a pattern to inspect it
            up close — arrows move between patterns.
          </p>
        </div>
        <span className="rounded-full border border-line bg-pearl px-3 py-1.5 text-[11px] text-muted">
          {patterns.length} {patterns.length === 1 ? "pattern" : "patterns"}
        </span>
      </div>

      <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {patterns.map((pattern, position) => (
          <li key={pattern.id}>
            <button
              type="button"
              onClick={() => setIndex(position)}
              data-pattern={pattern.reference ?? pattern.id}
              className="group block w-full overflow-hidden rounded-xl border border-line bg-pearl text-left transition-all hover:-translate-y-0.5 hover:shadow-soft"
            >
              <div className="relative aspect-square overflow-hidden bg-sand/60">
                <PatternImage
                  src={pattern.src}
                  alt={pattern.alt}
                  sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 260px"
                />
                <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-ink/70 text-ivory opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                  <Maximize2 className="h-3 w-3" aria-hidden />
                </span>
              </div>
              <div className="px-3 py-2.5">
                <p className="truncate text-[12px] font-medium leading-tight">{pattern.label || "Pattern"}</p>
                {pattern.reference && (
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-muted">{pattern.reference}</p>
                )}
                {pattern.note && (
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-graphite">{pattern.note}</p>
                )}
              </div>
            </button>
          </li>
        ))}
      </ol>

      {index !== null && (
        <Lightbox
          items={patterns}
          index={index}
          onIndex={setIndex}
          onClose={() => setIndex(null)}
          allowDownload={allowDownload}
        />
      )}
    </section>
  );
}

/** next/image with a shimmer placeholder until the file has decoded. */
function PatternImage({ src, alt, sizes }: { src: string; alt: string; sizes: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {!loaded && <div className="skeleton absolute inset-0" aria-hidden />}
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        loading="lazy"
        onLoad={() => setLoaded(true)}
        className={`object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </>
  );
}
