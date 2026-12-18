"use client";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

export default function CountdownChip({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const mins = Math.floor((new Date(deadline).getTime() - now) / 60000);
  const tone =
    mins < 60
      ? "bg-surface text-danger border-danger"
      : mins < 180
        ? "bg-warning-bg text-warning-text border-warning-text"
        : "bg-surface text-text-muted border-border";
  const text = mins < 0 ? "Past deadline" : mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min left` : `${mins} min left`;
  return (
    <span className={`tabular-nums inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm ${tone}`}>
      <Clock size={14} aria-hidden="true" />
      {text}
    </span>
  );
}
