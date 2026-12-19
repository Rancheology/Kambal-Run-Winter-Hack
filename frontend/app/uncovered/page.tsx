"use client";
import { PackageCheck } from "lucide-react";
import CountdownChip from "@/components/CountdownChip";
import EmptyState from "@/components/EmptyState";
import { hindiFor } from "@/components/NeedCard";
import { getUncovered } from "@/lib/api";
import { usePoll } from "@/lib/poll";

export default function Uncovered() {
  const { data, error } = usePoll(getUncovered);
  return (
    <div className="wide flex flex-col gap-4">
      <h1 className="text-[28px] font-bold">Uncovered tonight</h1>
      {!data ? (
        <p role="status">{error ? "Couldn't load. Retrying…" : "Loading..."}</p>
      ) : data.length === 0 ? (
        <div role="status">
          <EmptyState icon={PackageCheck} text="Every shelter is covered for tonight." actionLabel="See the board" actionHref="/tonight/" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map(({ shelter, needs }) => (
          <section key={shelter.shelterId} className="card p-4">
            <h2 className="text-lg font-semibold">{shelter.name}</h2>
            <p className="text-sm text-text-muted">{shelter.area}</p>
            <ul className="mt-3 flex flex-col gap-3">
              {needs.map((n) => {
                const hi = hindiFor(n.item);
                return (
                  <li key={n.needId} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {n.itemLabel}
                      {hi && <span lang="hi"> ({hi})</span>}, <span className="tabular-nums">{n.remaining.toLocaleString("en-IN")} left</span>
                    </span>
                    <CountdownChip deadline={n.deadline} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        </div>
      )}
    </div>
  );
}
