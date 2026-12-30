"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Cloud, GitCompare, SlidersHorizontal } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Advisor", icon: SlidersHorizontal },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/how-we-decide", label: "How we decide", icon: BookOpen },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
            <Cloud className="w-4 h-4 text-white" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 text-sm tracking-tight">
                CloudWise
              </span>
              <span className="hidden sm:inline-block text-[10px] font-medium text-slate-500 border border-slate-200 bg-slate-50 rounded px-1.5 py-0.5">
                ABES · P2
              </span>
            </div>
          </div>
        </Link>

        <nav aria-label="Primary" className="flex items-center h-full gap-1 sm:gap-2">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`h-full inline-flex items-center gap-1.5 px-2.5 sm:px-3 text-sm font-medium border-b-2 transition-colors ${
                  active
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          Simulated INR
        </span>
      </div>
    </header>
  );
}
