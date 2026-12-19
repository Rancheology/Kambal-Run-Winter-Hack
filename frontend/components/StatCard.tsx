"use client";
import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";

const fmtN = (n: number) => Math.round(n).toLocaleString("en-IN");

// Counts up to `value` over ~600 ms; jumps under reduced motion.
function useCountUp(value: number | null) {
  const [shown, setShown] = useState<number | null>(null);
  const from = useRef(0);
  useEffect(() => {
    if (value === null) return;
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, (now - t0) / 600);
      from.current = start + (value - start) * k;
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return value === null ? null : (shown ?? 0);
}

// color: a text-* class that matches the bar segment for this number.
export default function StatCard({ icon: Icon, label, value, color = "text-text" }: { icon: LucideIcon; label: string; value: number | null; color?: string }) {
  const shown = useCountUp(value);
  return (
    <div className="card px-4 py-3">
      <div className="flex items-center gap-2 text-sm text-text-muted">
        <Icon size={16} aria-hidden="true" />
        {label}
      </div>
      <p className={`text-3xl font-bold tabular-nums sm:text-4xl ${color}`}>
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
    </div>
  );
}
