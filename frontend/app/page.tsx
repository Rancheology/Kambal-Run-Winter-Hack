"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import HeroArt from "@/components/HeroArt";
import TonightDashboard from "@/components/TonightDashboard";
import { fmt, totals, useNeeds } from "@/lib/tonight";

export default function Home() {
  const { data, error } = useNeeds();
  const t = data ? totals(data) : null;
  const pct = t && t.needed > 0 ? Math.round((t.delivered / t.needed) * 100) : 0;
  return (
    <div className="wide flex flex-col gap-8">
      <div className="grid items-center gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-4">
          <h1 className="max-w-[26ch] text-[32px] font-bold leading-tight sm:text-4xl lg:text-[40px]">
            Tonight the cold reaches <span className="text-primary">every bed that has no blanket on it.</span>
          </h1>
          <p className="max-w-[56ch] text-lg text-text-muted">
            Kambal Run coordinates volunteers so every shelter request is filled. Claim a delivery and help warm Delhi&apos;s night.
          </p>
          {t && (
            <div className="flex max-w-xl flex-col gap-1.5">
              <p className="font-semibold">Live Warmth Meter • {pct}% of tonight&apos;s need covered</p>
              <div role="progressbar" aria-label="Share of tonight's need delivered" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-border">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-seg-delivered transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-sm text-text-muted">{fmt(t.delivered)} of {fmt(t.needed)} blankets &amp; warm clothes covered</p>
            </div>
          )}
          <div className="mt-1 flex flex-wrap gap-3">
            <Link prefetch={false} href="/v" className="press flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-on-primary">
              Volunteer Now: Claim a Run
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link prefetch={false} href="/coordinator" className="press flex min-h-11 items-center rounded-xl border border-border-strong px-5 font-semibold hover:bg-surface">
              Coordinator Intake
            </Link>
          </div>
        </div>
        <div className="hidden justify-center md:flex">
          <HeroArt />
        </div>
      </div>
      <TonightDashboard needs={data} error={!!error} />
    </div>
  );
}
