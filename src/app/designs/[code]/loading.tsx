import { DesignDetailSkeleton, LoadingAnnouncement } from "@/components/skeletons";

export default function DesignLoading() {
  return (
    <div className="container-page py-6">
      <LoadingAnnouncement label="Loading this design" />
      <DesignDetailSkeleton />
    </div>
  );
}
