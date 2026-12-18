export default function PortalLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-24 rounded-3xl border border-[#E5D9C5] bg-white p-6">
        <div className="h-5 w-44 rounded bg-[#E5D9C5]/60" />
        <div className="mt-3 h-4 w-64 rounded bg-[#E5D9C5]/40" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-44 rounded-3xl border border-[#E5D9C5] bg-white p-5">
            <div className="h-4 w-28 rounded bg-[#E5D9C5]/50" />
            <div className="mt-4 h-8 w-32 rounded bg-[#E5D9C5]/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
