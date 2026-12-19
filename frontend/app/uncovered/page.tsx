"use client";
import CountdownChip from "@/components/CountdownChip";
import { hindiFor } from "@/components/NeedCard";
import { getUncovered } from "@/lib/api";
import { usePoll } from "@/lib/poll";

export default function Uncovered() {
  const { data, error } = usePoll(getUncovered);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[22px] font-semibold">Uncovered tonight</h1>
      {!data ? (
        <p role="status">{error ? "Couldn't load. Retrying…" : "Loading..."}</p>
      ) : data.length === 0 ? (
        <p role="status" className="rounded-xl border border-success p-4 font-semibold text-success">
          Every shelter is covered for tonight.
        </p>
      ) : (
        data.map(({ shelter, needs }) => (
          <section key={shelter.shelterId} className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-lg font-semibold">{shelter.name}</h2>
            <p className="text-sm text-text-muted">{shelter.area}</p>
            <ul className="mt-3 flex flex-col gap-3">
              {needs.map((n) => {
                const hi = hindiFor(n.item);
                return (
                  <li key={n.needId} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {n.itemLabel}
                      {hi && <span lang="hi"> ({hi})</span>}, <span className="tabular-nums">{n.remaining} left</span>
                    </span>
                    <CountdownChip deadline={n.deadline} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
