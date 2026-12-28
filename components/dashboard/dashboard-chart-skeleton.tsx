import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder in the shape of the loaded graph card, so nothing moves when it arrives. */
export default function DashboardChartSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-5 w-64 max-w-full" />
        </div>
        <Skeleton className="h-9 w-full md:w-44" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => (
          <Skeleton key={tile} className="h-[4.125rem] w-full rounded-md" />
        ))}
      </div>
      <div className="pb-1">
        <Skeleton className="h-64 w-full rounded-md" />
        <Skeleton className="mt-1.5 h-8 w-full rounded-md" />
      </div>
      <div className="flex flex-wrap gap-4">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-5 w-24" />
      </div>
    </div>
  );
}
