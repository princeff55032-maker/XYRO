import Link from "next/link";
import { ArrowRight, Download, Smartphone } from "lucide-react";

const WINDOWS_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL ||
  "https://github.com/princeff55032-maker/XYRO/releases/latest";

const ANDROID_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_ANDROID_DOWNLOAD_URL ||
  "https://github.com/princeff55032-maker/XYRO/actions/workflows/build-android.yml";

export function CTA() {
  return (
    <section className="relative mx-auto max-w-6xl px-6 py-16 md:py-24">
      <div className="rounded-3xl border border-[#E5D9C5] bg-white px-6 py-14 text-center md:px-12 md:py-20 shadow-[0_12px_36px_rgba(51,40,30,0.04)]">
        <h2 className="mx-auto max-w-2xl text-balance font-display font-bold text-[#33281E] text-fluid-headline">
          Ready to retire the spreadsheet?
        </h2>

        <p className="mx-auto mt-4 max-w-xl text-balance text-fluid-body leading-relaxed text-[#5C4D40]">
          Set up your gym in minutes, import your existing member CSV, and start tracking attendance and renewals today.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/register"
            className="btn-primary inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full px-8 text-sm font-semibold text-white cursor-pointer"
          >
            <span>Start free workspace</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="btn-ghost inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full px-8 text-sm font-semibold text-[#33281E] cursor-pointer"
          >
            Sign in
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-[#5C4D40]">
          <a
            href={WINDOWS_DOWNLOAD_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[#8B5E34] hover:underline"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Windows app (.exe)</span>
          </a>
          <a
            href={ANDROID_DOWNLOAD_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[#8B5E34] hover:underline"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Member app for Android (.apk)</span>
          </a>
        </div>

        <p className="mt-6 text-xs text-[#5C4D40]">
          Free up to 50 members · No credit card required · Export your data anytime
        </p>
      </div>
    </section>
  );
}
