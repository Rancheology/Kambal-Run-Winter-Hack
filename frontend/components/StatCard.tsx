"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import Sparkline from "./Sparkline";

const fmtN = (n: number) => Math.round(n).toLocaleString("en-IN");

// Counts up to `value` over ~400 ms; jumps under reduced motion.
function useCountUp(value: number | null) {
  const [shown, setShown] = useState<number | null>(null);
  const from = useRef(0);
  useEffect(() => {
    if (value === null) return;
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, (now - t0) / 400);
      from.current = start + (value - start) * k;
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return value === null ? null : (shown ?? 0);
}

type Props = {
  icon: LucideIcon;
  label: string;
  value: number | null;
  color?: string; // text-* class matching the bar segment for this number
  extra?: ReactNode; // small coloured note beside the number
  sub?: ReactNode;
  spark?: number[];
  alert?: boolean; // red border, glow and dot
};

// The big number is the card's only <p>, and the first .sr-only; tests and screen readers read the final value there.
export default function StatCard({ icon: Icon, label, value, color = "text-text", extra, sub, spark, alert }: Props) {
  const shown = useCountUp(value);
  return (
    <div className={`card relative px-4 py-3 ${alert ? "border-danger shadow-[0_0_22px_rgba(248,113,113,0.28)]" : ""}`}>
      {alert && <span aria-hidden="true" className="absolute right-3 top-3 size-2.5 rounded-full bg-danger" />}
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon size={16} aria-hidden="true" className={color} />
        {label}
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <p className={`text-4xl font-bold tabular-nums ${color}`}>
              {value === null ? (
                "—"
              ) : (
                <>
                  {/* the animating digits are drawn by CSS so text queries and screen readers see only the final number */}
                  <span aria-hidden="true" data-v={fmtN(shown ?? 0)} className="after:content-[attr(data-v)]" />
                  <span className="sr-only">{fmtN(value)}</span>
                </>
              )}
            </p>
            {extra && <span className="text-xs font-medium text-success">{extra}</span>}
          </div>
          {sub && <div className="text-xs text-text-muted">{sub}</div>}
        </div>
        {spark && <Sparkline values={spark} className={`hidden h-8 w-14 shrink-0 sm:block ${color}`} />}
      </div>
    </div>
  );
}
