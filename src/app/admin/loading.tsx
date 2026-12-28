import { LoadingAnnouncement, PageHeaderSkeleton, StatsSkeleton } from "@/components/skeletons";

/**
 * Covers every admin route that does not define its own loading.tsx — the shell
 * (sidebar, header) is already painted by admin/layout.tsx, so only the panel
 * area shimmers.
 */
export default function AdminLoading() {
  return (
    <div className="mx-auto max-w-6xl">
      <LoadingAnnouncement label="Loading the dashboard" />
      <PageHeaderSkeleton />
      <StatsSkeleton count={4} />
      <div className="mt-8 space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton h-14 w-full rounded-xl" aria-hidden />
        ))}
      </div>
    </div>
  );
}
