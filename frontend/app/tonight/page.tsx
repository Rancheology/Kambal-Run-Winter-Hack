"use client";
import { CheckCircle2, Footprints, XCircle } from "lucide-react";
import CountdownChip from "@/components/CountdownChip";
import SegmentedBar from "@/components/SegmentedBar";
import TonightStats from "@/components/TonightStats";
import type { ClaimStatus } from "@/lib/api";
import { plural } from "@/lib/format";
import { ago, firstName, fmt, latestClaims, shelterRows, statusText, useNeeds } from "@/lib/tonight";

const icons: Record<ClaimStatus, typeof Footprints> = { CLAIMED: Footprints, DELIVERED: CheckCircle2, LAPSED: XCircle };

export default function Tonight() {
  const { data, error } = useNeeds();
  const rows = data ? shelterRows(data) : [];
  const feed = data ? latestClaims(data) : [];
  return (
    <div className="wide flex flex-col gap-6">
      <h1 className="text-[28px] font-bold">Tonight</h1>
      <TonightStats needs={data} error={!!error} />
      {data && (
        <div className="grid gap-6 lg:grid-cols-[3fr_2fr] lg:items-start">
          <section aria-labelledby="shelters-h" className="grid content-start gap-3 xl:grid-cols-2">
            <h2 id="shelters-h" className="text-lg font-semibold xl:col-span-2">Shelters</h2>
            {rows.length === 0 && <p className="text-sm text-text-muted xl:col-span-2">No requests tonight yet.</p>}
            {rows.map((r) => (
              <article key={r.shelterId} className="card flex flex-col gap-3 p-4" data-testid="shelter-row">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{r.name}</h3>
                    <p className="text-sm text-text-muted">{r.area}</p>
                  </div>
                  {r.remaining === 0 ? (
                    <span className="rounded-full border border-success px-3 py-1 text-sm font-semibold text-success">Covered</span>
                  ) : r.deadline && !Number.isNaN(Date.parse(r.deadline)) ? (
                    <CountdownChip deadline={r.deadline} />
                  ) : null}
                </div>
                <SegmentedBar delivered={r.delivered} pending={r.pending} remaining={r.remaining} />
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
                  <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full bg-seg-delivered" />Delivered <b className="text-seg-delivered">{fmt(r.delivered)}</b></li>
                  <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full bg-seg-way" />On the way <b className="text-seg-way">{fmt(r.pending)}</b></li>
                  <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-full bg-seg-needed" />Still needed <b className="text-seg-needed">{fmt(r.remaining)}</b></li>
                </ul>
              </article>
            ))}
          </section>
          <section aria-labelledby="feed-h" className="card p-4">
            <h2 id="feed-h" className="text-lg font-semibold">Latest claims</h2>
            {feed.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">No claims yet tonight.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {feed.map((c) => {
                  const Icon = icons[c.status] ?? Footprints;
                  return (
                    <li key={c.claimId} data-testid="feed-item" className="text-sm">
                      <p>
                        <span className="font-semibold">{firstName(c.volunteerName)}</span> · {plural(Number(c.qty) || 0, c.itemLabel)}
                      </p>
                      <p className="text-text-muted">{c.shelterName}</p>
                      <p className="flex items-center gap-1.5 text-text-muted">
                        <Icon size={14} aria-hidden="true" />
                        {[statusText[c.status], ago(c.claimedAt)].filter(Boolean).join(" · ")}
                      </p>
                      {c.status === "LAPSED" && <p className="text-text-muted">Reopened automatically</p>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
      {error && data ? <p role="status" className="text-sm text-text-muted">Couldn&apos;t refresh. Showing the last numbers.</p> : null}
    </div>
  );
}
