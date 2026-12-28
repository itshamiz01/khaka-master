import { DesignGridSkeleton, FiltersSkeleton, LoadingAnnouncement, PageHeaderSkeleton } from "@/components/skeletons";

export default function DesignsLoading() {
  return (
    <div className="container-page py-8">
      <LoadingAnnouncement label="Loading designs" />
      <PageHeaderSkeleton />
      <FiltersSkeleton />
      <DesignGridSkeleton count={8} />
    </div>
  );
}
