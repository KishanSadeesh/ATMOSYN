export function SkeletonLoader() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
      {/* AQI Widget Skeleton */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <div className="h-4 bg-slate-200 rounded w-1/3"></div>
          <div className="h-6 bg-slate-200 rounded-full w-20"></div>
        </div>
        <div className="flex items-baseline gap-4 my-2">
          <div className="h-16 bg-slate-200 rounded w-28"></div>
          <div className="h-8 bg-slate-200 rounded w-36"></div>
        </div>
        <div className="h-14 bg-slate-200 rounded-xl w-full"></div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-14 bg-slate-100 rounded-lg"></div>
          ))}
        </div>
      </div>

      {/* Weather Widget Skeleton */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <div className="h-4 bg-slate-200 rounded w-1/2"></div>
          <div className="h-4 bg-slate-200 rounded w-12"></div>
        </div>
        <div className="flex items-baseline gap-4 my-2">
          <div className="h-14 bg-slate-200 rounded w-24"></div>
          <div className="h-6 bg-slate-200 rounded w-28"></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-lg"></div>
          ))}
        </div>
      </div>
    </div>
  );
}
