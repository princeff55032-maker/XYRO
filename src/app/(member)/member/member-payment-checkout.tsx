"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { renewMemberPlanOnlineAction } from "./actions";

type ProviderCheckout = {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  gymName: string;
  description: string;
};

let checkoutScriptPromise: Promise<boolean> | null = null;

function loadCheckoutScript(): Promise<boolean> {
  if (
    typeof window !== "undefined" &&
    window.location.protocol !== "https:" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return Promise.resolve(false);
  }
  if (checkoutScriptPromise) return checkoutScriptPromise;
  checkoutScriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      checkoutScriptPromise = null;
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return checkoutScriptPromise;
}

export function MemberPaymentCheckout({
  memberName,
  gymName,
  currentPlanName,
  planPrice,
}: {
  memberName: string;
  gymName: string;
  currentPlanName?: string;
  planPrice?: number;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingRequest, setPendingRequest] = useState<{
    transactionId: string;
    amount: number;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Auto-open renewal checkout when opened via 1-click reminder link (/member?renew=1)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("renew") === "1") {
      const timer = window.setTimeout(() => setIsOpen(true), 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const price = planPrice && planPrice > 0 ? planPrice : null;

  const openProviderCheckout = async (
    checkout: ProviderCheckout,
    onPaid: () => void
  ): Promise<boolean> => {
    const loaded = await loadCheckoutScript();
    if (!loaded) return false;

    const RazorpayCtor = (
      window as unknown as {
        Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
      }
    ).Razorpay;
    if (!RazorpayCtor) return false;

    const instance = new RazorpayCtor({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.gymName,
      description: checkout.description,
      theme: { color: "#8B5E34" },
      // The browser never activates the plan. The signed webhook does that.
      handler: () => {
        onPaid();
      },
      modal: {
        ondismiss: () =>
          setErrorMessage(
            "Payment window closed. No payment was taken. Try again when you are ready."
          ),
      },
    });

    instance.open();
    return true;
  };

  const handleRequestRenewal = async () => {
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const res = await renewMemberPlanOnlineAction();

      if (!res.ok) {
        setErrorMessage(res.error || "Could not start the online payment. Please try again.");
        return;
      }

      const opened = await openProviderCheckout(res.checkout!, () => {
        setPendingRequest({ transactionId: res.transactionId, amount: res.amount });
        router.refresh();
      });

      if (!opened) {
        setErrorMessage(
          "Could not open the secure payment window. Pay at the front desk or try again."
        );
      }
    } catch {
      setErrorMessage("Network error starting the online payment. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        onClick={() => {
          setPendingRequest(null);
          setErrorMessage(null);
          setIsOpen(true);
        }}
        className="btn-primary inline-flex items-center gap-2 h-9 px-4 text-xs font-bold text-white cursor-pointer"
      >
        <CreditCard className="h-3.5 w-3.5" />
        <span>Pay / Renew Online</span>
      </Button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#33281E]/40 backdrop-blur-md animate-fade-up">
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#E5D9C5] bg-white shadow-[0_25px_70px_rgba(51,40,30,0.15)] text-left">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E5D9C5] bg-[#FAF9F7] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B5E34] text-white shadow-xs">
                  <CreditCard className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#33281E]">
                    Membership renewal
                  </h3>
                  <p className="text-[10px] text-[#6B5B4D]">{gymName}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close payment window"
                className="text-[#6B5B4D] hover:text-[#33281E] hover:bg-[#F3EFEA] rounded-lg transition cursor-pointer p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {pendingRequest ? (
                <div className="text-center py-4 space-y-3.5">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-amber-800">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h4 className="font-display text-xl font-bold text-[#33281E]">
                    Payment received
                  </h4>
                  <p className="text-xs text-[#6B5B4D] leading-relaxed">
                    Thank you, <strong className="text-[#33281E]">{memberName}</strong>. Razorpay
                    accepted your payment. Your plan{" "}
                    <strong className="text-[#8B5E34]">{currentPlanName || "Gym Plan"}</strong>{" "}
                    activates after the payment is confirmed.
                  </p>

                  <div className="rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] p-3.5 text-xs space-y-1.5 text-left">
                    <div className="flex justify-between text-[#6B5B4D]">
                      <span>Amount Paid:</span>
                      <strong className="text-[#33281E] font-mono">
                        ₹{pendingRequest.amount.toLocaleString()}
                      </strong>
                    </div>
                    <div className="flex justify-between text-[#6B5B4D]">
                      <span>Payment Reference:</span>
                      <span className="text-[#8B5E34] font-mono font-semibold break-all">
                        {pendingRequest.transactionId}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#6B5B4D]">
                      <span>Status:</span>
                      <Badge variant="warning" className="text-[10px]">
                        AWAITING CONFIRMATION
                      </Badge>
                    </div>
                  </div>

                  <Button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      router.refresh();
                    }}
                    className="btn-primary mt-2 h-10 w-full text-xs font-bold text-white"
                  >
                    Return to Member Dashboard
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Order Summary */}
                  <div className="rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] p-4 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-[#8B5E34]">
                        Renewal Package
                      </span>
                      <h4 className="font-display text-base font-bold text-[#33281E] mt-0.5">
                        {currentPlanName || "Gym Plan"}
                      </h4>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[#6B5B4D]">Amount</span>
                      <p className="font-display text-xl font-bold text-[#33281E]">
                        {price ? `₹${price.toLocaleString()}` : "Set by your plan"}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#6B5B4D] leading-relaxed">
                    Your payment is processed by Razorpay. The payment window shows the final
                    amount before you pay. Nothing is charged until you complete it.
                  </p>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <Button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleRequestRenewal}
                    className="btn-primary mt-2 h-11 w-full text-xs font-bold text-white cursor-pointer"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Opening secure payment...
                      </>
                    ) : (
                      <>
                        <CreditCard className="mr-1.5 h-4 w-4" />
                        {price
                          ? `Pay ₹${price.toLocaleString()} securely`
                          : "Continue to secure payment"}
                      </>
                    )}
                  </Button>

                  <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#6B5B4D] pt-1">
                    <ShieldCheck className="h-3 w-3 text-emerald-700" />
                    <span>Your plan activates only after the payment is confirmed.</span>
                  </div>

                  <p className="text-center text-[10px] text-[#6B5B4D]">
                    Online payment is not available? Pay at the front desk.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
