"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import type { Need } from "@/lib/api";
import { plural } from "@/lib/format";
import { firstName, fmt, shelterRows, shelterTitle, statusText, type ShelterRow } from "@/lib/tonight";
import CountdownChip from "./CountdownChip";
import SegmentedBar from "./SegmentedBar";

const dot = { CLAIMED: "bg-seg-way", DELIVERED: "bg-seg-delivered", LAPSED: "bg-text-muted" };
const minsLeft = (r: ShelterRow) => (r.deadline ? Date.parse(r.deadline) - Date.now() : NaN);
const urgent = (r: ShelterRow) => r.remaining > 0 && minsLeft(r) >= 0 && minsLeft(r) < 3600_000; // past-deadline shelters are not "urgent"
const filters = {
  all: { label: "All Shelters", test: () => true },
  urgent: { label: "Urgent Needs", test: urgent },
  way: { label: "On the Way", test: (r: ShelterRow) => r.pending > 0 },
  covered: { label: "Covered", test: (r: ShelterRow) => r.remaining === 0 },
};

function Row({ r }: { r: ShelterRow }) {
  const { title, simulated } = shelterTitle(r.name, r.area);
  const covered = r.remaining === 0;
  const done = r.claims.find((c) => c.status === "DELIVERED");
  return (
    <article className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center" data-testid="shelter-row">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
          <h3 className="font-semibold">{title}</h3>
          {simulated && <span className="rounded border border-border px-1.5 text-[11px] text-text-muted">simulated</span>}
          {covered ? (
            <span className="rounded-full border border-success px-3 py-1 text-sm font-semibold text-success">
              Covered ✓ {fmt(r.delivered)}/{fmt(r.total)} Delivered
            </span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 rounded-full border border-danger px-2.5 py-1 text-xs text-danger">
                <AlertTriangle size={14} aria-hidden="true" />
                {fmt(r.remaining)} left of {fmt(r.total)} needed
              </span>
              {r.deadline && !Number.isNaN(Date.parse(r.deadline)) && <CountdownChip deadline={r.deadline} till />}
            </>
          )}
        </div>
        <SegmentedBar delivered={r.delivered} pending={r.pending} remaining={r.remaining} />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full bg-seg-delivered" />Delivered: <b className="text-seg-delivered">{fmt(r.delivered)}</b></li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full bg-seg-way" />En route: <b className="text-seg-way">{fmt(r.pending)}</b></li>
          <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full bg-seg-needed" />Needed: <b className="text-seg-needed">{fmt(r.remaining)}</b></li>
        </ul>
        {covered ? (
          done && <p className="text-sm text-text-muted">{firstName(done.volunteerName) || "A volunteer"} delivered {plural(Number(done.qty) || 0, done.itemLabel)}</p>
        ) : (
          r.claims.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
              {r.claims.slice(0, 3).map((c) => (
                <li key={c.claimId} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={`size-2 rounded-full ${dot[c.status] ?? "bg-text-muted"}`} />
                  {firstName(c.volunteerName) || "A volunteer"} ({plural(Number(c.qty) || 0, c.itemLabel)} • {statusText[c.status] ?? c.status})
                </li>
              ))}
            </ul>
          )
        )}
      </div>
      {!covered && (
        <Link href="/v?view=needs" className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-on-primary">
          Claim Remaining {fmt(r.remaining)}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      )}
    </article>
  );
}

export default function ShelterBoard({ needs }: { needs: Need[] }) {
  const [f, setF] = useState<keyof typeof filters>("all");
  const rows = shelterRows(needs);
  const shown = rows.filter(filters[f].test);
  return (
    <section aria-labelledby="board-h" className="flex flex-col gap-3">
      <h2 id="board-h" className="text-xl font-semibold">Active Shelter Needs Board</h2>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(filters) as (keyof typeof filters)[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={f === k}
            onClick={() => setF(k)}
            className="min-h-11 rounded-full border border-border px-4 text-sm text-text-muted aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:font-semibold aria-pressed:text-primary"
          >
            {filters[k].label} ({rows.filter(filters[k].test).length})
          </button>
        ))}
      </div>
      {rows.length === 0 && <p className="text-sm text-text-muted">No requests tonight yet.</p>}
      {rows.length > 0 && shown.length === 0 && <p className="text-sm text-text-muted">No shelters in this view.</p>}
      {shown.map((r) => <Row key={r.shelterId} r={r} />)}
    </section>
  );
}
