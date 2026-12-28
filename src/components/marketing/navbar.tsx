"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";

const links = [
  { href: "#features", label: "Features" },
  { href: "#platform", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b transition-colors duration-200",
        scrolled
          ? "border-[#E5D9C5] bg-[#F9F8F6]/95 backdrop-blur-md shadow-[0_2px_16px_rgba(51,40,30,0.05)]"
          : "border-transparent bg-[#F9F8F6]/80 backdrop-blur-xs"
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="shrink-0 transition-opacity duration-150 hover:opacity-80">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary navigation">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-[#5C4D40] transition-colors duration-150 hover:text-[#33281E]"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold text-[#33281E] transition-colors duration-150 hover:bg-[#F3EFEA]"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="btn-primary inline-flex h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
          >
            Start free
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E5D9C5] bg-white text-[#33281E] transition-colors duration-150 hover:border-[#8B5E34] hover:text-[#8B5E34] md:hidden cursor-pointer"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#E5D9C5] bg-white px-6 py-4 shadow-[0_12px_32px_rgba(51,40,30,0.08)] md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-sm font-medium text-[#33281E] transition-colors hover:bg-[#F3EFEA] hover:text-[#8B5E34]"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-3 flex gap-3 border-t border-[#E5D9C5] pt-3">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="btn-ghost flex h-11 flex-1 items-center justify-center rounded-full text-sm font-semibold text-[#33281E]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                onClick={() => setOpen(false)}
                className="btn-primary flex h-11 flex-1 items-center justify-center rounded-full text-sm font-semibold text-white"
              >
                Start free
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
