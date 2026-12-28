import { DesignGridSkeleton, LoadingAnnouncement, PageHeaderSkeleton } from "@/components/skeletons";

export default function HomeLoading() {
  return (
    <div className="container-page py-10">
      <LoadingAnnouncement label="Loading the catalogue" />
      <PageHeaderSkeleton />
      <DesignGridSkeleton count={8} />
    </div>
  );
}
