"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Thermometer, User } from "lucide-react";
import { useLastOk } from "@/lib/poll";
import { getVolunteer } from "@/lib/volunteer";
import { coldLabel, useWeather } from "@/lib/weather";
import Avatar from "./Avatar";

const nav = [
  { href: "/tonight", label: "Tonight (Live)" },
  { href: "/v", label: "Volunteer" },
  { href: "/coordinator", label: "Coordinator" },
  { href: "/uncovered", label: "Uncovered" },
];

// Home and /tonight get the amber "Delhi NCR" badge; the other pages a subtitle under the name.
const subtitle: Record<string, string> = {
  "/coordinator": "Coordinator Command • Delhi NCR",
  "/v": "Volunteer Portal • Delhi NCR",
  "/uncovered": "Delhi NCR • Live Community Action",
};

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="22" height="16" rx="3" fill="var(--primary)" />
      <path d="M3 12h22M3 17h22" stroke="var(--bg)" strokeWidth="1.5" />
      <path d="M19 6v16" stroke="var(--bg)" strokeWidth="1.5" />
    </svg>
  );
}

function Live() {
  const last = useLastOk();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex flex-col items-center gap-0.5 text-center">
      <span className="flex items-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-2 py-0.5 text-xs font-bold tracking-wide text-success">
        <span aria-hidden="true" className="live-dot size-2 rounded-full bg-success" />
        LIVE
      </span>
      {last !== null && <span className="whitespace-nowrap text-[11px] text-text-muted">Updated {Math.max(0, Math.round((now - last) / 1000))}s ago</span>}
    </div>
  );
}

function WeatherChip() {
  const w = useWeather();
  if (!w) return null;
  const t = Math.round(w.tempC);
  return (
    <div className="flex items-center gap-2 text-xs">
      <Thermometer size={20} aria-hidden="true" className="text-primary" />
      <div className="leading-tight">
        <p className="font-semibold">
          <span className="sm:hidden">{t}°C</span>
          <span className="hidden sm:inline">{w.city} Temp: {t}°C</span>
        </p>
        <p className="hidden text-text-muted sm:block">({coldLabel(w.tempC)})</p>
      </div>
    </div>
  );
}

// Re-read on every render: the header re-renders on navigation and on each poll, so signing up on /v shows up soon.
function UserChip() {
  const name = useSyncExternalStore(() => () => {}, () => getVolunteer()?.name ?? "", () => "");
  return name ? (
    <Link prefetch={false} href="/v" className="flex min-h-11 items-center gap-2 rounded-xl px-1">
      <Avatar name={name} />
      <span className="leading-tight">
        <span className="block text-sm font-semibold">{name}</span>
        <span className="block text-xs text-text-muted">Volunteer</span>
      </span>
    </Link>
  ) : (
    <Link prefetch={false} href="/v" className="flex min-h-11 items-center gap-2 rounded-xl border border-border-strong px-3 text-sm font-semibold hover:bg-surface">
      <User size={16} aria-hidden="true" />
      Volunteer Login
    </Link>
  );
}

export default function Header() {
  const path = usePathname().replace(/\/$/, "") || "/";
  const sub = subtitle[path];
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    // below ~340px the pill row scrolls; move it only as far as needed to show the whole current label
    const el = strip.current;
    const cur = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (!el || !cur) return;
    if (cur.offsetLeft < el.scrollLeft) el.scrollLeft = cur.offsetLeft - 4;
    else if (cur.offsetLeft + cur.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollLeft = cur.offsetLeft + cur.offsetWidth - el.clientWidth + 4;
  }, [path]);
  return (
    <header className="border-b border-border">
      <div className="shell flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-2">
            <Link prefetch={false} href="/" className="flex min-h-11 items-center gap-2 text-lg font-bold">
              <Logo />
              Kambal Run
            </Link>
            {!sub && <span className="hidden rounded border border-primary/60 px-1.5 text-[11px] font-semibold text-primary sm:block">Delhi NCR</span>}
          </div>
          {sub && <p className="-mt-2 hidden pl-9 text-[11px] text-text-muted sm:block">{sub}</p>}
        </div>
        <nav
          ref={strip}
          aria-label="Main"
          className="order-last flex w-full gap-0.5 overflow-x-auto rounded-xl border border-border bg-surface/60 p-1 [scrollbar-width:none] lg:order-none lg:w-auto"
        >
          {nav.map(({ href, label }) => (
            <Link
              prefetch={false}
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className="press flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-1.5 text-[13px] font-medium text-text-muted hover:text-text aria-[current=page]:bg-primary aria-[current=page]:font-semibold aria-[current=page]:text-on-primary sm:px-4 sm:text-sm"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-3 sm:gap-4">
          <Live />
          <WeatherChip />
          <div className="hidden md:block">
            <UserChip />
          </div>
        </div>
      </div>
    </header>
  );
}
