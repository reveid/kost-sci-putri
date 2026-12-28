import { Skeleton } from '@/components/ui/skeleton'

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-32 rounded-full bg-slate-200/80" />
        <Skeleton className="h-8 w-64 rounded-xl bg-slate-200/80" />
        <Skeleton className="h-4 w-96 max-w-full rounded-lg bg-slate-200/70" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="rounded-2xl border border-slate-200/70 bg-white p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24 bg-slate-200/70" />
              <Skeleton className="size-9 rounded-xl bg-slate-200/70" />
            </div>
            <Skeleton className="h-8 w-16 bg-slate-200/80" />
            <Skeleton className="h-3 w-28 bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2].map((n) => (
          <div
            key={n}
            className="rounded-2xl border border-slate-200/70 bg-white p-6 space-y-4"
          >
            <Skeleton className="h-5 w-44 bg-slate-200/80" />
            <Skeleton className="h-20 w-full rounded-xl bg-slate-100" />
            <Skeleton className="h-9 w-full rounded-xl bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  )
}
