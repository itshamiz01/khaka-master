import { LoadingAnnouncement, PageHeaderSkeleton, TableSkeleton } from "@/components/skeletons";

export default function OrdersLoading() {
  return (
    <div className="container-page py-8">
      <LoadingAnnouncement label="Loading your orders" />
      <PageHeaderSkeleton />
      <TableSkeleton rows={4} columns={3} />
    </div>
  );
}
