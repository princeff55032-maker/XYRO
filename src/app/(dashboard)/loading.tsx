export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-[#E5D9C5]/60" />
          <div className="h-4 w-72 rounded-md bg-[#E5D9C5]/40" />
        </div>
        <div className="h-9 w-36 rounded-xl bg-[#E5D9C5]/50" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl border border-[#E5D9C5] bg-white p-5">
            <div className="h-3.5 w-24 rounded bg-[#E5D9C5]/50" />
            <div className="mt-4 h-7 w-28 rounded bg-[#E5D9C5]/70" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="h-72 rounded-2xl border border-[#E5D9C5] bg-white lg:col-span-2" />
        <div className="h-72 rounded-2xl border border-[#E5D9C5] bg-white" />
      </div>
    </div>
  );
}
