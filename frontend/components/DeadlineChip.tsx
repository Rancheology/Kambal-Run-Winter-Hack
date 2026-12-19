"use client";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

// "4 h 24 min left (Deliver by 11:00 PM)"; red under 1 hour, amber otherwise. critical adds "CRITICAL •" when red.
export default function DeadlineChip({ deadline, label, critical }: { deadline: string; label: string; critical?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const mins = Math.floor((new Date(deadline).getTime() - now) / 60000);
  const red = mins < 60;
  const text = mins < 0 ? "Past deadline" : mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min left` : `${mins} min left`;
  const at = new Date(deadline).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return (
    <span className={`tabular-nums inline-flex flex-wrap items-center gap-x-1.5 rounded-full border px-3 py-1 text-sm ${red ? "border-danger bg-danger/10 text-danger" : "border-primary bg-warning-bg text-warning-text"}`}>
      <Clock size={14} aria-hidden="true" />
      {critical && red && mins >= 0 && <b>CRITICAL •</b>}
      <span>{text}</span>
      {mins >= 0 && <span>({label} {at})</span>}
    </span>
  );
}
