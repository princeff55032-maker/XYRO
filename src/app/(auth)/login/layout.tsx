import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to your XYRO workspace to manage members, payments, attendance and trainers.",
  alternates: { canonical: "/login" },
  openGraph: {
    title: "Sign in to XYRO",
    description: "Access your gym workspace.",
    url: "/login",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sign in to XYRO",
    description: "Access your gym workspace.",
  },
  robots: { index: false, follow: true },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
