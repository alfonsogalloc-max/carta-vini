"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useStore } from "@/lib/store";

export function PageHeader({ title, back, action }: { title: string; back?: boolean; action?: ReactNode }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-line bg-background/95 px-4 backdrop-blur no-print">
      {back && (
        <button onClick={() => router.back()} aria-label="Indietro" className="-ml-2 rounded-full p-2 text-xl leading-none">
          ‹
        </button>
      )}
      <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
      {action}
    </header>
  );
}

const NAV = [
  { href: "/", label: "Home", icon: "⌂" },
  { href: "/vini", label: "Vini", icon: "🍷" },
  { href: "/aggiungi", label: "Aggiungi", icon: "+" },
  { href: "/da-confermare", label: "Da confermare", icon: "✓" },
  { href: "/prezzi", label: "Prezzi", icon: "€" },
];

export function BottomNav() {
  const path = usePathname();
  const { state } = useStore();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur no-print">
      <ul className="mx-auto flex max-w-xl justify-around">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          const isAdd = n.href === "/aggiungi";
          return (
            <li key={n.href} className="flex-1">
              <Link
                href={n.href}
                className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "text-wine font-semibold" : "text-muted"}`}
              >
                <span
                  className={
                    isAdd
                      ? "flex h-9 w-9 items-center justify-center rounded-full bg-wine text-2xl leading-none text-white"
                      : "flex h-9 items-center text-lg leading-none"
                  }
                >
                  {n.icon}
                </span>
                {n.label}
                {n.href === "/da-confermare" && state.pending.length > 0 && (
                  <span className="absolute right-[22%] top-1 rounded-full bg-wine px-1.5 text-[10px] font-bold text-white">
                    {state.pending.length}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-white p-4 ${className}`}>{children}</div>;
}

export function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "warn" | "wine" }) {
  const cls =
    tone === "warn" ? "bg-amber-100 text-amber-900" : tone === "wine" ? "bg-wine-soft text-wine" : "bg-stone-100 text-stone-700";
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-xl border border-line bg-white px-3 py-2.5 outline-none focus:border-wine focus:ring-2 focus:ring-wine/20";

export const btnPrimary =
  "inline-flex items-center justify-center rounded-xl bg-wine px-4 py-3 font-semibold text-white active:opacity-80 disabled:opacity-40";
export const btnSecondary =
  "inline-flex items-center justify-center rounded-xl border border-line bg-white px-4 py-3 font-semibold active:bg-stone-50";

/** Converte "12,50" o "12.50" in numero. */
export const parseEuro = (s: string) => {
  const n = parseFloat(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export function Loading() {
  return <div className="p-8 text-center text-muted">Caricamento…</div>;
}
