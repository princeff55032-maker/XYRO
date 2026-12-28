import Link from "next/link";
import { notFound } from "next/navigation";
import prisma from "@/lib/db";
import { PublicTrialForm } from "./trial-form";
import { ShieldCheck, MapPin, Sparkles } from "lucide-react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ gymCode: string }>;
}) {
  const { gymCode } = await params;
  const code = (gymCode || "").toUpperCase();
  const gym = await prisma.gym.findFirst({
    where: { gymCode: code, deletedAt: null, status: "ACTIVE" },
    select: { name: true },
  });

  if (!gym) return { title: "Gym Free Trial — XYRO" };
  return {
    title: `Free 1-Day Workout Pass — ${gym.name}`,
    description: `Book your free trial session at ${gym.name}. Powered by XYRO.`,
  };
}

export default async function PublicTrialPage({
  params,
  searchParams,
}: {
  params: Promise<{ gymCode: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { gymCode } = await params;
  const { ref } = await searchParams;
  const referredBy =
    typeof ref === "string"
      ? ref.trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || undefined
      : undefined;
  const code = (gymCode || "").toUpperCase();
  const gym = await prisma.gym.findFirst({
    where: { gymCode: code, deletedAt: null, status: "ACTIVE" },
    select: {
      id: true,
      name: true,
      gymCode: true,
      address: true,
      city: true,
      phone: true,
      email: true,
    },
  });

  if (!gym) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#33281E] flex flex-col justify-between">
      {/* Top Navbar */}
      <header className="border-b border-[#E5D9C5] bg-white/90 backdrop-blur-xl sticky top-0 z-40">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition-opacity">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B5E34] text-white font-display font-bold">
              X
            </div>
            <span className="font-display font-bold tracking-widest text-[#33281E] text-sm">
              XYRO
            </span>
          </Link>

          <div className="text-right">
            <span className="text-xs font-semibold text-[#33281E] capitalize">{gym.name}</span>
            <p className="text-[10px] font-medium text-[#5C4D40]">Official Partner Facility</p>
          </div>
        </div>
      </header>

      {/* Main Hero & Form */}
      <main className="mx-auto w-full max-w-5xl px-6 py-12 pt-14 flex-1 flex flex-col justify-center">
        <div className="grid gap-12 lg:grid-cols-12 items-center">
          {/* Left Column Info */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5D9C5] bg-white px-3.5 py-1 text-xs font-semibold text-[#8B5E34] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Complimentary Gym Access Pass</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#33281E] leading-tight">
              Start Your Fitness Journey at{" "}
              <span className="text-[#8B5E34] capitalize">
                {gym.name}
              </span>
            </h1>

            <p className="text-sm text-[#5C4D40] leading-relaxed">
              Step into a premium workout space equipped with certified fitness trainers, modern strength machines, and motivating fitness classes.
            </p>

            <div className="space-y-3 pt-2 text-xs text-[#33281E]">
              <div className="flex items-center gap-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5D9C5] bg-white text-[#8B5E34]">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <span>Zero obligation, no credit card required to claim trial.</span>
              </div>

              {gym.address && (
                <div className="flex items-center gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5D9C5] bg-white text-[#8B5E34]">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <span>
                    {gym.address}
                    {gym.city ? `, ${gym.city}` : ""}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column Form */}
          <div className="lg:col-span-6">
            <PublicTrialForm
              gymCode={gym.gymCode}
              gymName={gym.name}
              gymAddress={gym.address}
              referredBy={referredBy}
            />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5D9C5] py-6 text-center text-xs text-[#5C4D40]">
        Powered by <Link href="/" className="font-bold text-[#33281E] hover:text-[#8B5E34]">XYRO</Link>
      </footer>
    </div>
  );
}
