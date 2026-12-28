import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Users,
} from "lucide-react";
import prisma from "@/lib/db";
import { formatCurrency } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ gymCode: string }>;
}): Promise<Metadata> {
  const { gymCode } = await params;
  const code = (gymCode || "").trim().toUpperCase();
  const gym = await prisma.gym.findFirst({
    where: { gymCode: code, deletedAt: null, status: "ACTIVE" },
    select: { name: true, city: true, description: true },
  });

  if (!gym) return { title: "Gym Page — XYRO" };
  return {
    title: `${gym.name}${gym.city ? ` · ${gym.city}` : ""} — Plans & Free Trial`,
    description:
      gym.description ||
      `View membership plans, class timings, and book a free trial session at ${gym.name}.`,
  };
}

export default async function PublicGymMicrositePage({
  params,
}: {
  params: Promise<{ gymCode: string }>;
}) {
  const { gymCode } = await params;
  const code = (gymCode || "").trim().toUpperCase();

  const gym = await prisma.gym.findFirst({
    where: { gymCode: code, deletedAt: null, status: "ACTIVE" },
    select: {
      id: true,
      name: true,
      gymCode: true,
      description: true,
      address: true,
      city: true,
      state: true,
      phone: true,
      email: true,
      settings: {
        select: {
          openingTime: true,
          closingTime: true,
          workingDays: true,
        },
      },
      membershipPlans: {
        where: { deletedAt: null, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { price: "asc" }],
        select: {
          id: true,
          name: true,
          description: true,
          durationDays: true,
          price: true,
          features: true,
          classesIncluded: true,
          personalTraining: true,
        },
      },
      classes: {
        where: { isActive: true },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        take: 12,
        select: {
          id: true,
          name: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          maxCapacity: true,
        },
      },
    },
  });

  if (!gym) {
    notFound();
  }

  const cleanPhone = (gym.phone || "").replace(/\D/g, "");
  const whatsappHref =
    cleanPhone.length >= 10
      ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${encodeURIComponent(
          `Hi ${gym.name}, I found your gym page and would like to know more about memberships.`
        )}`
      : null;

  const locationLine = [gym.address, gym.city, gym.state].filter(Boolean).join(", ");
  const hoursLine =
    gym.settings?.openingTime && gym.settings?.closingTime
      ? `${gym.settings.openingTime} – ${gym.settings.closingTime}`
      : null;

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#33281E]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5D9C5] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold text-[#33281E]">
              {gym.name}
            </p>
            {gym.city && (
              <p className="truncate text-xs text-[#5C4D40]">{gym.city}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden min-h-[40px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 sm:inline-flex"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            )}
            <Link
              href={`/trial/${encodeURIComponent(gym.gymCode)}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#8B5E34] px-4 text-xs font-semibold text-white transition hover:bg-[#754E29]"
            >
              Book free trial
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-14 px-6 py-12 md:py-16">
        {/* Hero */}
        <section className="rounded-2xl border border-[#E5D9C5] bg-white p-7 md:p-12">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-8">
              <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
                {gym.gymCode}
              </p>
              <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-[#33281E] sm:text-5xl">
                {gym.name}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#5C4D40] sm:text-base">
                {gym.description ||
                  "Modern training floor, structured coaching, and hassle-free 30-second QR access."}
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={`/trial/${encodeURIComponent(gym.gymCode)}`}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#8B5E34] px-6 text-sm font-semibold text-white transition hover:bg-[#754E29]"
                >
                  <span>Claim 1-day free pass</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[#D4C3A9] bg-white px-6 text-sm font-semibold text-[#33281E] transition hover:border-[#8B5E34] hover:bg-[#F3EFEA]"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-700" />
                    <span>Chat on WhatsApp</span>
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-5 text-xs lg:col-span-4">
              <p className="font-mono text-[10px] font-bold tracking-wider text-[#8B5E34] uppercase">
                Visit details
              </p>
              {hoursLine && (
                <div className="flex items-start gap-2.5 text-[#33281E]">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5E34]" />
                  <div>
                    <p className="font-semibold tabular-nums">{hoursLine}</p>
                    {gym.settings?.workingDays && gym.settings.workingDays.length > 0 && (
                      <p className="text-[11px] text-[#5C4D40]">
                        {gym.settings.workingDays.join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              )}
              {locationLine && (
                <div className="flex items-start gap-2.5 text-[#33281E]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5E34]" />
                  <span>{locationLine}</span>
                </div>
              )}
              {gym.phone && (
                <div className="flex items-center gap-2.5 text-[#33281E]">
                  <Phone className="h-4 w-4 shrink-0 text-[#8B5E34]" />
                  <a href={`tel:${gym.phone}`} className="font-mono font-semibold hover:underline tabular-nums">
                    {gym.phone}
                  </a>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Membership Plans */}
        <section className="space-y-6">
          <div>
            <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
              Membership plans
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#33281E] sm:text-3xl">
              Simple, transparent options.
            </h2>
          </div>

          {gym.membershipPlans.length === 0 ? (
            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-10 text-center text-sm text-[#5C4D40]">
              Plans are being updated. Message reception or book a free trial to get current rates.
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {gym.membershipPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex h-full flex-col justify-between rounded-2xl border border-[#E5D9C5] bg-white p-6"
                >
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#33281E]">
                      {plan.name}
                    </h3>
                    <p className="mt-2 font-display text-3xl font-extrabold text-[#8B5E34] tabular-nums">
                      {formatCurrency(Number(plan.price))}
                      <span className="ml-1 font-mono text-xs font-medium text-[#5C4D40]">
                        / {plan.durationDays}d
                      </span>
                    </p>
                    {plan.description && (
                      <p className="mt-3 text-xs leading-relaxed text-[#5C4D40]">
                        {plan.description}
                      </p>
                    )}

                    <ul className="mt-4 space-y-2 text-xs text-[#33281E]">
                      {plan.classesIncluded && (
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                          Group classes included
                        </li>
                      )}
                      {plan.personalTraining && (
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                          Personal training included
                        </li>
                      )}
                      {plan.features.slice(0, 5).map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                          {feat}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/trial/${encodeURIComponent(gym.gymCode)}`}
                    className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-full border border-[#D4C3A9] bg-[#F9F8F6] text-xs font-semibold text-[#33281E] transition hover:border-[#8B5E34] hover:bg-[#F3EFEA]"
                  >
                    Start with a free trial
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Class Timetable */}
        {gym.classes.length > 0 && (
          <section className="space-y-6">
            <div>
              <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
                Class schedule
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#33281E] sm:text-3xl">
                Weekly group sessions.
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gym.classes.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-2xl border border-[#E5D9C5] bg-white p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E5D9C5] bg-[#F9F8F6] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#8B5E34]">
                      <CalendarDays className="h-3 w-3" />
                      {cls.dayOfWeek}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5C4D40] tabular-nums">
                      <Users className="h-3 w-3" />
                      {cls.maxCapacity} max
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#33281E]">
                    {cls.name}
                  </h3>
                  <p className="font-mono text-xs text-[#5C4D40] tabular-nums">
                    {cls.startTime} – {cls.endTime}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-[#E5D9C5] bg-white py-6 text-center text-xs text-[#5C4D40]">
        Powered by{" "}
        <Link href="/" className="font-display font-bold text-[#8B5E34] hover:underline">
          XYRO
        </Link>{" "}
        · Modern gym operations
      </footer>
    </div>
  );
}
