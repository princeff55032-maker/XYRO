import Link from "next/link";
import { Logo } from "./logo";
import { ShieldCheck } from "lucide-react";

const WINDOWS_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL ||
  "https://github.com/princeff55032-maker/XYRO/releases/latest";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Operations Suite", href: "#features" },
      { label: "System Architecture", href: "#platform" },
      { label: "Commercial Pricing", href: "#pricing" },
      { label: "Windows App (.exe)", href: WINDOWS_DOWNLOAD_URL, external: true },
    ],
  },
  {
    title: "Workspaces",
    links: [
      { label: "Start Free Gym", href: "/register" },
      { label: "Owner & Staff Login", href: "/login" },
      { label: "Member & Coach Portal", href: "/login" },
      { label: "Forgot Password", href: "/forgot-password" },
    ],
  },
  {
    title: "Legal & Trust",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-[#3D2E20] bg-[#231A11] text-[#F3EFEA]">
      <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="space-y-4">
            <div className="[&_span]:!text-white">
              <Logo />
            </div>
            <p className="max-w-xs text-xs md:text-sm leading-relaxed text-[#D4C3A9]">
              The operating system for modern gyms and fitness centers. Built for speed, auditability, and multi-portal control.
            </p>
          </div>

          {columns.map((c) => (
            <div key={c.title}>
              <h4 className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#E5D9C5] uppercase">
                {c.title}
              </h4>
              <ul className="mt-5 space-y-2.5">
                {c.links.map((l) => (
                  <li key={l.label}>
                    {"external" in l && l.external ? (
                      <a
                        href={l.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[#D4C3A9] transition-colors duration-200 hover:text-white"
                      >
                        {l.label}
                      </a>
                    ) : (
                      <Link
                        href={l.href}
                        className="text-xs text-[#D4C3A9] transition-colors duration-200 hover:text-white"
                      >
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row">
          <p className="text-xs text-[#D4C3A9]">
            © {new Date().getFullYear()} XYRO Fitness Technologies. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#D4C3A9]">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#E5D9C5]" />
              <span>Tenant-Isolated Workspace</span>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>Encrypted Passwords &amp; Audit Logs</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
