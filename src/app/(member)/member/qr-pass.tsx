"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import QRCode from "qrcode";
import {
  QrCode,
  ShieldCheck,
  RefreshCw,
  Clock,
  AlertCircle,
  Maximize2,
  WifiOff,
  Sun,
  Moon,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getSignedMemberQrPassAction } from "./actions";

export function MemberQrPass({
  memberId,
  memberName,
  gymName,
  gymCode,
  planName,
  timeSlot,
  isValid: initialValid,
}: {
  memberId: string;
  memberName: string;
  gymName: string;
  gymCode: string;
  planName?: string;
  timeSlot?: string | null;
  isValid: boolean;
}) {
  const [qrUrl, setQrUrl] = useState<string>("");
  const [secondsRemaining, setSecondsRemaining] = useState<number>(30);
  const [isValid, setIsValid] = useState<boolean>(initialValid);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [gateModeOpen, setGateModeOpen] = useState(false);
  const [gateDark, setGateDark] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const isFetchingRef = useRef(false);

  const fetchSignedPass = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    setRefreshing(true);
    setError(null);

    try {
      const res = await getSignedMemberQrPassAction();
      if (res.ok) {
        setIsValid(res.isValid);
        const url = await QRCode.toDataURL(res.qrToken, {
          width: 320,
          margin: 1,
          color: {
            dark: "#1A1410",
            light: "#FFFFFF",
          },
        });
        setQrUrl(url);
        setSecondsRemaining(30);
      } else {
        setError(res.error);
      }
    } catch {
      setError("Failed to refresh dynamic pass. Check network connection.");
    } finally {
      setRefreshing(false);
      isFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    const initialFetch = window.setTimeout(() => {
      void fetchSignedPass();
    }, 0);

    const refreshTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchSignedPass();
      }
    }, 30000);

    const countdownTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        setSecondsRemaining((prev) => (prev > 1 ? prev - 1 : 30));
      }
    }, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchSignedPass();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onOnline = () => {
      setIsOffline(false);
      void fetchSignedPass();
    };
    const onOffline = () => {
      setIsOffline(true);
    };
    const offlineCheckTimer = window.setTimeout(() => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOffline(true);
      }
    }, 0);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      window.clearTimeout(initialFetch);
      window.clearTimeout(offlineCheckTimer);
      clearInterval(refreshTimer);
      clearInterval(countdownTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [fetchSignedPass]);

  // Close Gate Mode on Escape key
  useEffect(() => {
    if (!gateModeOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGateModeOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [gateModeOpen]);

  // Keep phone screen awake while full-screen Gate Mode is open
  useEffect(() => {
    if (!gateModeOpen) return;
    let wakeLock: { release?: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request("screen")
        .then((sentinel) => {
          wakeLock = sentinel;
        })
        .catch(() => {
          // Ignore unsupported or denied wake lock requests
        });
    }
    return () => {
      void wakeLock?.release?.().catch(() => {});
    };
  }, [gateModeOpen]);

  const progressPct = Math.max(0, Math.min(100, (secondsRemaining / 30) * 100));

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white p-6 md:p-8">
        {isOffline && (
          <div
            role="status"
            className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
              <span>Offline — connect to refresh your 30s pass.</span>
            </span>
            <button
              type="button"
              onClick={fetchSignedPass}
              disabled={refreshing}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          {/* Member Details & Pass Status */}
          <div className="text-center md:text-left">
            <div className="flex items-center justify-center gap-2 md:justify-start">
              <span className="font-mono text-[11px] font-bold text-[#8B5E34]">
                {gymName} ({gymCode})
              </span>
              <Badge variant={isValid ? "success" : "destructive"}>
                {isValid ? "Active Pass" : "Pass Inactive"}
              </Badge>
            </div>

            <h2 className="mt-2 font-display text-2xl font-bold text-[#33281E] md:text-3xl">
              {memberName}
            </h2>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5 text-xs text-[#5C4D40] md:justify-start">
              <span className="font-mono font-bold text-[#8B5E34]">{memberId}</span>
              <span>·</span>
              <span className="font-semibold text-[#33281E]">
                {planName ?? "Standard Pass"}
              </span>
              {timeSlot && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#E5D9C5] bg-[#F9F8F6] px-2 py-0.5 text-[10px] font-semibold text-[#8B5E34]">
                    <Clock className="h-2.5 w-2.5" />
                    {timeSlot}
                  </span>
                </>
              )}
            </div>

            <p className="mt-4 max-w-sm text-xs leading-relaxed text-[#5C4D40]">
              Present this dynamic digital pass at turnstile gates or the front-desk kiosk for instant verification.
            </p>

            {/* Countdown Pill + Smooth Progress Bar */}
            <div className="mt-4 max-w-xs mx-auto md:mx-0 space-y-1.5">
              <div className="inline-flex w-full items-center justify-between gap-2 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 py-1.5 text-xs text-[#5C4D40]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#8B5E34]" />
                  <span>Auto-refreshes in</span>
                </span>
                <strong className="font-mono text-[#33281E] tabular-nums">{secondsRemaining}s</strong>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3EFEA]">
                <div
                  className="h-full rounded-full bg-[#8B5E34] transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {error && (
              <div className="mt-3 flex items-center justify-center md:justify-start gap-1.5 text-xs text-red-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Dynamic QR Code Container */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => qrUrl && setGateModeOpen(true)}
              aria-label="Expand QR pass for gate scanning"
              className="group relative flex h-52 w-52 items-center justify-center rounded-2xl border-2 border-[#E5D9C5] bg-white p-3 shadow-md transition hover:border-[#8B5E34] cursor-pointer"
            >
              {qrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrUrl}
                  alt="Cryptographically signed dynamic member pass"
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode className="h-16 w-16 animate-pulse text-[#5C4D40]" />
              )}
              {qrUrl && (
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-[#231A11]/85 px-2 py-1 text-[10px] font-semibold text-white">
                  <Maximize2 className="h-2.5 w-2.5" />
                  <span>Gate Mode</span>
                </span>
              )}
            </button>

            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-[11px] font-mono font-medium text-[#5C4D40]">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                <span>Signed Anti-Forgery Pass</span>
              </span>
              <button
                type="button"
                onClick={fetchSignedPass}
                disabled={refreshing}
                title="Force Refresh QR Pass"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8B5E34] hover:underline cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen High-Contrast Gate Scan Modal */}
      {gateModeOpen && qrUrl && (
        <div
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 text-center transition-colors ${
            gateDark ? "bg-[#14110F] text-[#F9F8F6]" : "bg-white text-[#33281E]"
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen turnstile QR pass"
        >
          <div className="absolute right-5 top-5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGateDark((d) => !d)}
              aria-pressed={gateDark}
              aria-label={gateDark ? "Use light Gate Mode background" : "Use dark Gate Mode background"}
              className={`flex h-11 w-11 items-center justify-center rounded-full border cursor-pointer ${
                gateDark
                  ? "border-[#5C4D40] bg-[#231B14] text-[#D4A373] hover:border-[#D4A373]"
                  : "border-[#E5D9C5] bg-[#F9F8F6] text-[#33281E] hover:border-[#8B5E34]"
              }`}
            >
              {gateDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setGateModeOpen(false)}
              aria-label="Close Gate Mode"
              className={`flex h-11 w-11 items-center justify-center rounded-full border cursor-pointer ${
                gateDark
                  ? "border-[#5C4D40] bg-[#231B14] text-[#F9F8F6] hover:border-[#D4A373]"
                  : "border-[#E5D9C5] bg-[#F9F8F6] text-[#33281E] hover:border-[#8B5E34]"
              }`}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <Badge variant={isValid ? "success" : "destructive"}>
            {isValid ? "ACTIVE PASS" : "PASS INACTIVE"}
          </Badge>
          <h3 className={`mt-3 font-display text-2xl font-bold ${gateDark ? "text-[#F9F8F6]" : "text-[#33281E]"}`}>
            {memberName}
          </h3>
          <p className={`mt-1 font-mono text-xs font-semibold ${gateDark ? "text-[#D4A373]" : "text-[#8B5E34]"}`}>
            {memberId} · {gymName}
          </p>

          {/* Always keep pure white quiet zone around the QR image for optical scanner reliability */}
          <div className="my-6 rounded-2xl border-2 border-[#E5D9C5] bg-white p-4 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt="Full-screen member QR pass"
              className="h-64 w-64 object-contain sm:h-72 sm:w-72"
            />
          </div>

          <p className={`font-mono text-xs tabular-nums ${gateDark ? "text-[#E5D9C5]" : "text-[#5C4D40]"}`}>
            Hold steady at scanner · Refreshes in{" "}
            <strong className={gateDark ? "text-white" : "text-[#33281E]"}>{secondsRemaining}s</strong>
          </p>
          <p
            className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
              gateDark
                ? "border-[#5C4D40] bg-[#231B14] text-[#E5D9C5]"
                : "border-[#E5D9C5] bg-[#F9F8F6] text-[#5C4D40]"
            }`}
          >
            <Sun className={`h-3.5 w-3.5 ${gateDark ? "text-[#D4A373]" : "text-[#8B5E34]"}`} />
            <span>Tip: Raise screen brightness if the scanner hesitates</span>
          </p>
        </div>
      )}
    </>
  );
}
