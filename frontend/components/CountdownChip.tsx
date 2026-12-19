"use client";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

// till: also show the clock time of the deadline, e.g. "29 min left till 11 PM".
export default function CountdownChip({ deadline, till }: { deadline: string; till?: boolean }) {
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
        : "bg-bg text-text-muted border-border";
  const text = mins < 0 ? "Past deadline" : mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min left` : `${mins} min left`;
  const at = new Date(deadline).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).replace(":00", "");
  return (
    <span className={`tabular-nums inline-flex items-center gap-1 rounded-full border py-1 ${till ? "px-2.5 text-xs" : "px-3 text-sm"} ${tone}`}>
      <Clock size={14} aria-hidden="true" />
      {till && mins >= 0 ? `${text} till ${at}` : text}
    </span>
  );
}
