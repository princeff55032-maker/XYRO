import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create your gym workspace",
  description:
    "Start with XYRO in minutes. Add members, plans, payments and attendance for your gym, with a free trial.",
  alternates: { canonical: "/register" },
  openGraph: {
    title: "Create your gym workspace — XYRO",
    description: "Run your gym. Better. Start free.",
    url: "/register",
  },
  twitter: {
    card: "summary_large_image",
    title: "Create your gym workspace — XYRO",
    description: "Run your gym. Better. Start free.",
  },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
