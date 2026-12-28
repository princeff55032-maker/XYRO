"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  ScanLine,
  Camera,
  CameraOff,
  CheckCircle2,
  XCircle,
  KeyRound,
  Plus,
  RotateCw,
  ShieldOff,
  Copy,
  Check,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  createAccessDeviceAction,
  rotateAccessDeviceAction,
  revokeAccessDeviceAction,
  type AccessDeviceResult,
} from "../actions";
import { formatDate } from "@/lib/utils";

type VerifyResponse = {
  status: string;
  granted: boolean;
  message: string;
  memberName?: string;
  memberId?: string;
  planName?: string;
  daysRemaining?: number;
};

export function KioskClient({ initialDevices }: { initialDevices: AccessDeviceResult[] }) {
  const [isPending, startTransition] = useTransition();
  const [scanInput, setScanInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [lastResult, setLastResult] = useState<VerifyResponse | null>(null);
  const [recentScans, setRecentScans] = useState<Array<VerifyResponse & { time: string }>>([]);

  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Device management
  const [devices, setDevices] = useState<AccessDeviceResult[]>(initialDevices);
  const [deviceName, setDeviceName] = useState("");
  const [newApiKey, setNewApiKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);

  const verifyPayload = async (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    setVerifying(true);
    try {
      const isJwtLike = trimmed.split(".").length === 3;
      const res = await fetch("/api/access/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          isJwtLike ? { qrPayload: trimmed, method: "QR_SCAN" } : { memberId: trimmed, method: "MANUAL" }
        ),
      });
      const data = (await res.json()) as VerifyResponse;
      setLastResult(data);
      setRecentScans((prev) => [
        { ...data, time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) },
        ...prev.slice(0, 9),
      ]);
      setScanInput("");
    } catch {
      setLastResult({
        status: "ACCESS_DENIED",
        granted: false,
        message: "Network error reaching verification endpoint.",
      });
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (!cameraActive) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let rafId = 0;

    async function startCamera() {
      setCameraError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setCameraError(
            "Camera preview is active, but automatic QR decoding requires a USB/Bluetooth scanner or Chromium BarcodeDetector support."
          );
          return;
        }

        const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
        let lastToken = "";
        let lastScanAt = 0;

        const scanLoop = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes[0]?.rawValue;
            if (raw && (raw !== lastToken || Date.now() - lastScanAt > 4000)) {
              lastToken = raw;
              lastScanAt = Date.now();
              await verifyPayload(raw);
            }
          } catch {
            // Ignore frame decode glitches
          }
          rafId = requestAnimationFrame(scanLoop);
        };
        rafId = requestAnimationFrame(scanLoop);
      } catch {
        setCameraError("Could not access webcam. Allow camera permissions or use a USB QR scanner.");
        setCameraActive(false);
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraActive]);

  const handleCreateDevice = (e: React.FormEvent) => {
    e.preventDefault();
    setDeviceError(null);
    setNewApiKey(null);
    startTransition(async () => {
      const res = await createAccessDeviceAction(deviceName);
      if (!res.ok || !res.data) {
        setDeviceError(res.error || "Failed to add device");
        return;
      }
      setDevices((prev) => [res.data!.device, ...prev]);
      setNewApiKey(res.data.apiKey);
      setDeviceName("");
    });
  };

  const handleRotate = (id: string) => {
    if (!window.confirm("Rotate this device API key? The old key will stop working immediately.")) {
      return;
    }
    setDeviceError(null);
    setNewApiKey(null);
    startTransition(async () => {
      const res = await rotateAccessDeviceAction(id);
      if (!res.ok || !res.data) {
        setDeviceError(res.error || "Failed to rotate key");
        return;
      }
      setDevices((prev) => prev.map((d) => (d.id === id ? res.data!.device : d)));
      setNewApiKey(res.data.apiKey);
    });
  };

  const handleRevoke = (id: string) => {
    if (!window.confirm("Revoke this device? Turnstile/kiosk requests using its key will be denied.")) {
      return;
    }
    setDeviceError(null);
    startTransition(async () => {
      const res = await revokeAccessDeviceAction(id);
      if (!res.ok) {
        setDeviceError(res.error || "Failed to revoke device");
        return;
      }
      setDevices((prev) =>
        prev.map((d) =>
          d.id === id ? { ...d, isActive: false, revokedAt: new Date().toISOString() } : d
        )
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5D9C5] pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#33281E] tracking-tight">
            Front-Desk QR Check-In Kiosk &amp; Turnstile API
          </h1>
          <p className="mt-1 text-xs text-[#6B5B4D]">
            Scan member dynamic QR passes via webcam or USB barcode scanner, and manage turnstile hardware keys.
          </p>
        </div>
        <Button
          type="button"
          variant={cameraActive ? "destructive" : "outline"}
          onClick={() => setCameraActive((v) => !v)}
          className="h-9.5 rounded-xl text-xs font-bold"
        >
          {cameraActive ? <CameraOff className="h-4 w-4 mr-1.5" /> : <Camera className="h-4 w-4 mr-1.5" />}
          {cameraActive ? "Stop Camera Scanner" : "Start Webcam Scanner"}
        </Button>
      </div>

      {/* Scanner + Result */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl border border-[#E5D9C5] bg-white p-6 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyPayload(scanInput);
            }}
            className="flex gap-2"
          >
            <input
              autoFocus
              aria-label="Scan QR token or enter Member ID"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Focus here for USB QR scanner or type Member ID (e.g. GYM_001-M-000001)..."
              className="h-11 flex-1 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 font-mono text-xs text-[#33281E] outline-none focus:border-[#8B5E34] focus:bg-white"
            />
            <Button type="submit" disabled={verifying} className="btn-primary h-11 rounded-xl px-5 text-xs font-bold text-white">
              {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4 mr-1.5" />}
              Verify
            </Button>
          </form>

          {cameraActive && (
            <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-black">
              <video ref={videoRef} className="h-64 w-full object-cover" muted playsInline />
            </div>
          )}

          {cameraError && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              {cameraError}
            </p>
          )}

          {lastResult ? (
            <div
              className={`rounded-2xl border p-5 ${
                lastResult.granted
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-red-300 bg-red-50 text-red-900"
              }`}
            >
              <div className="flex items-center gap-3">
                {lastResult.granted ? (
                  <CheckCircle2 className="h-8 w-8 text-emerald-700 shrink-0" />
                ) : (
                  <XCircle className="h-8 w-8 text-red-600 shrink-0" />
                )}
                <div>
                  <p className="font-mono text-xs font-bold uppercase">{lastResult.status}</p>
                  <p className="font-display text-lg font-bold">
                    {lastResult.memberName || lastResult.message}
                  </p>
                  <p className="text-xs opacity-90">{lastResult.message}</p>
                  {lastResult.planName && (
                    <p className="mt-1 font-mono text-[11px]">
                      Plan: <strong>{lastResult.planName}</strong> · {lastResult.daysRemaining ?? 0}d left
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#E5D9C5] bg-[#F9F8F6] py-12 text-center text-xs text-[#6B5B4D]">
              Waiting for next member QR scan or ID lookup…
            </div>
          )}
        </div>

        {/* Live Feed */}
        <div className="lg:col-span-5 rounded-3xl border border-[#E5D9C5] bg-white p-6">
          <h2 className="font-display text-base font-bold text-[#33281E] border-b border-[#E5D9C5] pb-3">
            Session Scan Log
          </h2>
          <div className="mt-4 space-y-2.5">
            {recentScans.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#6B5B4D]">No scans in this kiosk session yet.</p>
            ) : (
              recentScans.map((s, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#33281E]">{s.memberName || s.status}</p>
                    <p className="text-[11px] text-[#6B5B4D]">{s.time} · {s.message}</p>
                  </div>
                  <Badge variant={s.granted ? "success" : "destructive"} className="font-mono text-[10px]">
                    {s.granted ? "GRANTED" : "DENIED"}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Hardware Turnstile Devices */}
      <div className="rounded-3xl border border-[#E5D9C5] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5D9C5] pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#33281E] flex items-center gap-2 flex-wrap">
              <KeyRound className="h-4 w-4 text-[#8B5E34]" />
              <span>Hardware Access Devices</span>
              <code className="rounded bg-[#F3EFEA] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#8B5E34]">
                /api/access/verify
              </code>
            </h2>
            <p className="text-xs text-[#6B5B4D] mt-0.5">
              Provision API keys (
              <code className="rounded bg-[#F3EFEA] px-1 py-0.5 font-mono text-[11px] text-[#33281E]">
                x-device-key
              </code>
              ) for physical turnstiles, RFID readers, and dedicated reception scanners.
            </p>
          </div>
          <form onSubmit={handleCreateDevice} className="flex gap-2">
            <input
              required
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="Turnstile Gate 1"
              className="h-9.5 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
            />
            <Button type="submit" disabled={isPending} className="btn-primary h-9.5 rounded-xl text-xs font-bold text-white">
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add Device
            </Button>
          </form>
        </div>

        {deviceError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {deviceError}
          </div>
        )}

        {newApiKey && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 space-y-2">
            <p className="text-xs font-bold text-emerald-900">
              Device API Key Created (shown once — copy now):
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-white px-3 py-2 font-mono text-xs text-[#33281E] border border-emerald-200">
                {newApiKey}
              </code>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(newApiKey);
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 2000);
                }}
              >
                {copiedKey ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[#E5D9C5]">
          {devices.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#6B5B4D]">No hardware devices provisioned yet.</p>
          ) : (
            devices.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[#33281E]">{d.name}</p>
                  <p className="font-mono text-[11px] text-[#6B5B4D]">
                    Prefix: {d.keyPrefix}… · Last used: {d.lastUsedAt ? formatDate(d.lastUsedAt) : "Never"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={d.isActive ? "success" : "destructive"} className="font-mono text-[10px]">
                    {d.isActive ? "ACTIVE" : "REVOKED"}
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleRotate(d.id)}
                    className="h-8 rounded-lg text-[11px]"
                  >
                    <RotateCw className="h-3 w-3 mr-1" />
                    Rotate Key
                  </Button>
                  {d.isActive && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isPending}
                      onClick={() => handleRevoke(d.id)}
                      className="h-8 rounded-lg text-[11px]"
                    >
                      <ShieldOff className="h-3 w-3 mr-1" />
                      Revoke
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
