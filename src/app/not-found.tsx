import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#F9F8F6] px-6 text-center text-[#33281E]">
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#8B5E34]">404</p>
      <h1 className="font-display text-3xl font-bold">This page does not exist</h1>
      <p className="max-w-md text-sm text-[#6B5B4D]">
        The link may be old or mistyped. Go back to the home page or sign in to your workspace.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="rounded-xl border border-[#E5D9C5] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#F3EFEA]"
        >
          Home
        </Link>
        <Link
          href="/login"
          className="rounded-xl bg-[#8B5E34] px-4 py-2 text-sm font-bold text-white hover:bg-[#774F2B]"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
