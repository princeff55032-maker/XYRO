"use client";

import { FileSpreadsheet, FileCode2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildGstr3bCsv,
  buildTallyPrimeXml,
  type AccountingPaymentRow,
} from "@/lib/accounting/tally-export";

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportTallyGstButtons({
  gymName,
  rows,
}: {
  gymName: string;
  rows: AccountingPaymentRow[];
}) {
  const dateStamp = () => new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={rows.length === 0}
        onClick={() =>
          downloadFile(
            buildGstr3bCsv(rows),
            `xyro_gstr3b_sac999723_${dateStamp()}.csv`,
            "text/csv;charset=utf-8;"
          )
        }
        className="inline-flex h-9.5 items-center gap-1.5 rounded-xl border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] hover:border-[#8B5E34] hover:bg-[#F3EFEA] cursor-pointer disabled:opacity-50"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-[#8B5E34]" />
        <span>GSTR-3B CSV</span>
      </Button>

      <Button
        type="button"
        variant="outline"
        disabled={rows.length === 0}
        onClick={() =>
          downloadFile(
            buildTallyPrimeXml(gymName, rows),
            `xyro_tallyprime_vouchers_${dateStamp()}.xml`,
            "application/xml;charset=utf-8;"
          )
        }
        className="inline-flex h-9.5 items-center gap-1.5 rounded-xl border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] hover:border-[#8B5E34] hover:bg-[#F3EFEA] cursor-pointer disabled:opacity-50"
      >
        <FileCode2 className="h-3.5 w-3.5 text-[#8B5E34]" />
        <span>Tally XML</span>
      </Button>
    </div>
  );
}
