import Link from "next/link";
import { Logo } from "./logo";
import { ShieldCheck } from "lucide-react";

const WINDOWS_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL ||
  "https://github.com/princeff55032-maker/XYRO/releases/latest";

const ANDROID_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_ANDROID_DOWNLOAD_URL ||
  "https://github.com/princeff55032-maker/XYRO/actions/workflows/build-android.yml";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "How it works", href: "#platform" },
      { label: "Pricing", href: "#pricing" },
      { label: "Download apps", href: "/download" },
      { label: "System status", href: "/status" },
      { label: "Windows app (.exe)", href: WINDOWS_DOWNLOAD_URL, external: true },
      { label: "Android app (.apk)", href: ANDROID_DOWNLOAD_URL, external: true },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Start free", href: "/register" },
      { label: "Owner & staff login", href: "/login" },
      { label: "Member login", href: "/login?callbackUrl=/member" },
      { label: "Forgot password", href: "/forgot-password" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of service", href: "/terms" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-[#3D2E20] bg-[#231A11] text-[#F3EFEA]">
      <div className="mx-auto max-w-6xl px-6 py-14 md:py-16">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="space-y-4">
            <div className="[&_span]:!text-white">
              <Logo />
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-[#E5D9C5]/90">
              Members, billing, dynamic QR attendance, and coaching — built for modern gyms.
            </p>
          </div>

          {columns.map((c) => (
            <div key={c.title}>
              <h4 className="font-mono text-[11px] font-bold tracking-[0.18em] text-[#FFFFFF] uppercase">
                {c.title}
              </h4>
              <ul className="mt-4 space-y-2.5">
                {c.links.map((l) => (
                  <li key={l.label}>
                    {"external" in l && l.external ? (
                      <a
                        href={l.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm text-[#E5D9C5]/85 transition-colors duration-150 hover:text-white"
                      >
                        {l.label}
                      </a>
                    ) : (
                      <Link
                        href={l.href}
                        className="text-sm text-[#E5D9C5]/85 transition-colors duration-150 hover:text-white"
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

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/15 pt-7 text-xs text-[#E5D9C5]/85 sm:flex-row">
          <p>© {new Date().getFullYear()} XYRO. All rights reserved.</p>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#E5D9C5]" />
            <span>Private data per gym · Encrypted &amp; audit-logged</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
