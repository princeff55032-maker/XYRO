import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, Globe, Monitor, Smartphone, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/marketing/navbar";
import { Footer } from "@/components/marketing/footer";

export const metadata: Metadata = {
  title: "Download XYRO — Windows, Android & Web",
  description:
    "Install XYro - gym os for Windows desktop, the XYRO Member Android app, or launch instantly in your browser.",
  alternates: { canonical: "/download" },
};

const WINDOWS_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL ||
  "https://github.com/princeff55032-maker/XYRO/releases/latest";

const ANDROID_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_ANDROID_DOWNLOAD_URL ||
  "https://github.com/princeff55032-maker/XYRO/actions/workflows/build-android.yml";

export default function DownloadPage() {
  return (
    <main className="landing-page flex min-h-screen flex-col bg-[#F9F8F6] text-[#33281E]">
      <Navbar />

      <div className="mx-auto w-full max-w-6xl flex-1 px-6 pt-32 pb-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#8B5E34] uppercase">
            Downloads
          </p>
          <h1 className="mt-3 text-balance font-display text-3xl font-extrabold tracking-tight text-[#33281E] sm:text-5xl">
            Run XYRO on every screen in your gym.
          </h1>
          <p className="mt-4 text-balance text-sm leading-relaxed text-[#5C4D40] sm:text-base">
            One workspace synced in real time across the reception PC, coach phones, and member pocket passes.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {/* Windows Desktop */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#8B5E34] bg-white p-7">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#231B14] text-white">
                <Monitor className="h-6 w-6" />
              </div>
              <p className="mt-5 font-mono text-[10px] font-bold tracking-wider text-[#8B5E34] uppercase">
                Front Desk &amp; Owners
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#33281E]">
                XYro - gym os
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5C4D40]">
                Native Windows desktop installer built for reception desks, USB/webcam QR scanners, and thermal receipt printing.
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-[#5C4D40]">
                <li>· Windows 10 / 11 (64-bit)</li>
                <li>· Fast launch without browser tabs</li>
                <li>· Direct keyboard shortcuts (`Ctrl+K`)</li>
              </ul>
            </div>

            <a
              href={WINDOWS_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#8B5E34] px-5 text-sm font-semibold text-white transition hover:bg-[#754E29]"
            >
              <Download className="h-4 w-4" />
              Download .exe
            </a>
          </div>

          {/* Android Member App */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5D9C5] bg-white p-7">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
                <Smartphone className="h-6 w-6" />
              </div>
              <p className="mt-5 font-mono text-[10px] font-bold tracking-wider text-[#8B5E34] uppercase">
                Members Only
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#33281E]">
                XYRO Member App
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5C4D40]">
                Dedicated Android app for members to open their 30-second QR pass, check off workouts, use the floating rest timer, and renew plans.
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-[#5C4D40]">
                <li>· Android 8.0 or newer</li>
                <li>· Full-screen Gate Mode with Wake Lock</li>
                <li>· Dark gym-floor workout view</li>
              </ul>
            </div>

            <a
              href={ANDROID_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#D4C3A9] bg-white px-5 text-sm font-semibold text-[#33281E] transition hover:border-[#8B5E34] hover:bg-[#F3EFEA]"
            >
              <Download className="h-4 w-4 text-[#8B5E34]" />
              Get Android .apk
            </a>
          </div>

          {/* Web App */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5D9C5] bg-white p-7">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
                <Globe className="h-6 w-6" />
              </div>
              <p className="mt-5 font-mono text-[10px] font-bold tracking-wider text-[#8B5E34] uppercase">
                iOS, macOS &amp; Any Browser
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#33281E]">
                Web Workspace
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5C4D40]">
                Zero installation needed. Open XYRO on Safari, Chrome, or Edge and pin it to your home screen for app-like access.
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-[#5C4D40]">
                <li>· Works on iPhone, iPad, Mac &amp; Linux</li>
                <li>· Automatic instant updates</li>
                <li>· Owner, Coach &amp; Member portals</li>
              </ul>
            </div>

            <Link
              href="/login"
              className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#D4C3A9] bg-white px-5 text-sm font-semibold text-[#33281E] transition hover:border-[#8B5E34] hover:bg-[#F3EFEA]"
            >
              <span>Open web app</span>
              <ArrowRight className="h-4 w-4 text-[#8B5E34]" />
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#E5D9C5] bg-[#F3EFEA]/60 px-6 py-4 text-xs text-[#5C4D40]">
          <ShieldCheck className="h-4 w-4 text-[#8B5E34]" />
          <span>
            Windows and Android builds are published directly from GitHub Actions. Check{" "}
            <Link href="/status" className="font-semibold text-[#8B5E34] hover:underline">
              system status
            </Link>{" "}
            anytime.
          </span>
        </div>
      </div>

      <Footer />
    </main>
  );
}
