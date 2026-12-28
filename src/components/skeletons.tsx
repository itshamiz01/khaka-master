/**
 * Loading placeholders.
 *
 * Each one mirrors the real layout closely enough that nothing jumps when the data
 * arrives — same heights, same column counts, same gaps. They are aria-hidden: the
 * screen reader should hear "loading", not a description of grey rectangles.
 */

function Bar({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-md ${className}`} aria-hidden />;
}

export function PageHeaderSkeleton() {
  return (
    <div aria-hidden>
      <Bar className="h-3 w-24" />
      <Bar className="mt-4 h-9 w-[min(420px,80%)]" />
      <Bar className="mt-3 h-4 w-[min(560px,95%)]" />
    </div>
  );
}

/** Design cards: 2 up on phones, 4 up on desktop — identical to the real grid. */
export function DesignGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4"
      aria-hidden
    >
      {Array.from({ length: count }).map((_, index) => (
        <div key={index}>
          <div className="skeleton aspect-[4/5] w-full rounded-xl2" />
          <Bar className="mt-3 h-3.5 w-4/5" />
          <Bar className="mt-2 h-3 w-2/5" />
        </div>
      ))}
    </div>
  );
}

export function FiltersSkeleton() {
  return (
    <div className="mt-8 flex flex-wrap gap-2" aria-hidden>
      {[92, 76, 110, 84, 128, 70].map((width, index) => (
        <Bar key={index} className="h-9 rounded-full" />
      ))}
    </div>
  );
}

/** Design detail: hero on the left, buy column on the right, then the pattern grid. */
export function DesignDetailSkeleton() {
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]" aria-hidden>
      <div className="skeleton aspect-[4/5] w-full rounded-[1.75rem]" />
      <div>
        <Bar className="h-3 w-28" />
        <Bar className="mt-4 h-10 w-[min(360px,90%)]" />
        <Bar className="mt-3 h-4 w-[min(440px,95%)]" />
        <Bar className="mt-6 h-6 w-32" />
        <div className="mt-8 space-y-3">
          {[100, 84, 92, 76].map((width, index) => (
            <Bar key={index} className="h-4" />
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Bar className="h-11 w-40 rounded-full" />
          <Bar className="h-11 w-36 rounded-full" />
        </div>
      </div>

      <div className="lg:col-span-2">
        <Bar className="h-3 w-24" />
        <Bar className="mt-3 h-8 w-[min(420px,85%)]" />
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton aspect-square w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="mt-6 overflow-hidden rounded-xl2 border border-line/80 bg-pearl" aria-hidden>
      <div className="border-b border-line/70 px-5 py-3">
        <Bar className="h-3 w-32" />
      </div>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-6 border-b border-line/50 px-5 py-4 last:border-0">
          {Array.from({ length: columns }).map((_, columnIndex) => (
            <Bar
              key={columnIndex}
              className={`h-3.5 ${columnIndex === 0 ? "w-40" : "w-20"} ${columnIndex > 1 ? "hidden sm:block" : ""}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="mt-6 space-y-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="rounded-xl2 border border-line bg-pearl p-5">
          <Bar className="h-4 w-[min(280px,70%)]" />
          <Bar className="mt-3 h-3 w-[min(420px,90%)]" />
          <Bar className="mt-2 h-3 w-[min(320px,60%)]" />
        </div>
      ))}
    </div>
  );
}

export function StatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-xl2 border border-line bg-pearl p-5">
          <Bar className="h-3 w-20" />
          <Bar className="mt-3 h-7 w-24" />
        </div>
      ))}
    </div>
  );
}

/** Announce loading once, politely, for assistive tech. */
export function LoadingAnnouncement({ label }: { label: string }) {
  return (
    <p role="status" className="sr-only">
      {label}
    </p>
  );
}
