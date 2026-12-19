"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLastOk } from "@/lib/poll";

const nav = [
  { href: "/tonight", label: "Tonight" },
  { href: "/v", label: "Volunteer" },
  { href: "/coordinator", label: "Coordinator" },
  { href: "/uncovered", label: "Uncovered" },
];

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="22" height="16" rx="3" fill="var(--primary)" />
      <path d="M3 12h22M3 17h22" stroke="var(--bg)" strokeWidth="1.5" />
      <path d="M19 6v16" stroke="var(--bg)" strokeWidth="1.5" />
    </svg>
  );
}

function LiveDot() {
  const last = useLastOk();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <p className="flex items-center gap-2 text-xs text-text-muted">
      <span aria-hidden="true" className="live-dot size-2 rounded-full bg-success" />
      {last === null ? "Live" : `Live, updated ${Math.max(0, Math.round((now - last) / 1000))}s ago`}
    </p>
  );
}

export default function Header() {
  const path = usePathname().replace(/\/$/, "");
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-[720px] flex-wrap items-center justify-between gap-x-4 px-4 py-1 md:max-w-[calc(1200px+4rem)] md:px-8">
        <Link href="/" className="flex min-h-11 items-center gap-2 text-lg font-semibold">
          <Logo />
          Kambal Run
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center">
          {nav.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className="flex min-h-11 items-center px-2.5 text-sm font-medium text-text-muted hover:text-text aria-[current=page]:text-primary sm:px-3"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto flex max-w-[720px] justify-end px-4 pb-1 md:max-w-[calc(1200px+4rem)] md:px-8">
        <LiveDot />
      </div>
    </header>
  );
}
