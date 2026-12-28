import { LoadingAnnouncement, PageHeaderSkeleton, StatsSkeleton } from "@/components/skeletons";

export default function ProfileLoading() {
  return (
    <div className="container-page py-8">
      <LoadingAnnouncement label="Loading your profile" />
      <PageHeaderSkeleton />
      <StatsSkeleton count={3} />
    </div>
  );
}
