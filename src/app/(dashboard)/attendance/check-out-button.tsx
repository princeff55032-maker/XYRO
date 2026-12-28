"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Loader2 } from "lucide-react";
import { checkOutMemberAction } from "../actions";

export function CheckOutButton({ attendanceId }: { attendanceId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleCheckOut() {
    setLoading(true);
    await checkOutMemberAction(attendanceId);
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleCheckOut}
      disabled={loading}
      className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6B5B4D] transition hover:border-[#8B5E34] hover:text-[#33281E] disabled:opacity-50 cursor-pointer"
    >
      {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <LogOut className="h-3 w-3" />}
      <span>Check out</span>
    </button>
  );
}
