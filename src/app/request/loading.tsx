import { LoadingAnnouncement, PageHeaderSkeleton } from "@/components/skeletons";

export default function RequestLoading() {
  return (
    <div className="container-page py-8">
      <LoadingAnnouncement label="Loading the request form" />
      <PageHeaderSkeleton />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="skeleton h-12 w-full rounded-xl" aria-hidden />
          ))}
          <div className="skeleton h-28 w-full rounded-xl" aria-hidden />
        </div>
        <div className="skeleton h-64 w-full rounded-xl2" aria-hidden />
      </div>
    </div>
  );
}
