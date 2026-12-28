import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/db";
import { Logo } from "@/components/marketing/logo";
import { MemberNav } from "../(member)/member-nav";
import { LiveRefresh } from "@/components/live-refresh";
import { AiAssistant } from "@/components/ai-assistant";
import { homeForRole } from "@/lib/route-guard";
import type { Prisma } from "@prisma/client";

type TrainerLayoutRow = Prisma.TrainerGetPayload<{
  include: {
    gym: { select: { name: true; gymCode: true } };
    user: { select: { forcePasswordChange: true } };
  };
}>;

export default async function TrainerPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/trainer");
  }
  if (session.user.role !== "TRAINER" && session.user.role !== "SUPER_ADMIN") {
    redirect(homeForRole(session.user.role));
  }

  let trainer: TrainerLayoutRow | null = null;
  try {
    trainer = await prisma.trainer.findUnique({
      where: { userId: session.user.id },
      include: {
        gym: { select: { name: true, gymCode: true } },
        user: { select: { forcePasswordChange: true } },
      },
    });
  } catch (err) {
    console.error("[TrainerPortalLayout Error]:", err);
  }

  if (trainer?.user?.forcePasswordChange) {
    redirect("/change-password");
  }

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#33281E]">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5D9C5] bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/trainer">
              <Logo />
            </Link>
            <div className="hidden h-5 w-px bg-[#E5D9C5] sm:block" />
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-xs font-bold text-[#33281E]">
                {trainer?.gym?.name || "Trainer Portal"}
              </span>
              <span className="rounded-md bg-[#F3EFEA] px-2 py-0.5 font-mono text-[10px] font-medium text-[#6B5B4D]">
                {trainer?.gym?.gymCode || "XYRO-001"} · Coach
              </span>
            </div>
          </div>

          <MemberNav
            userName={session.user.name ?? "Coach"}
            gymName={`${trainer?.gym?.name || "Gym"} · Trainer`}
            signOutCallbackUrl="/login?callbackUrl=/trainer"
          />
        </div>
      </header>

      {/* Main Content Area */}
      <div className="relative min-h-[calc(100vh-65px)]">
        <main className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <LiveRefresh />
          {children}
        </main>
      </div>
      <AiAssistant />
    </div>
  );
}
