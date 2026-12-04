import { cn } from '@/lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-lg', className)} aria-hidden="true" />;
}

export function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <Skeleton className="aspect-[5/7] w-full rounded-none" />
      <div className="space-y-2 p-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="mt-3 h-6 w-24" />
      </div>
    </div>
  );
}

export function PriceSkeleton() {
  return (
    <div className="space-y-5" aria-label="Preise werden geladen" role="status">
      <div className="rounded-card border border-line bg-surface p-5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-4 h-14 w-48" />
        <div className="mt-5 grid grid-cols-3 gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      </div>
      <div className="rounded-card border border-line bg-surface p-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 h-36 w-full" />
      </div>
    </div>
  );
}
