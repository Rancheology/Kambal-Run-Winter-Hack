"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Copy, MessageCircle, PackageCheck, Share2, Store, Timer } from "lucide-react";
import DeadlineChip from "@/components/DeadlineChip";
import EmptyState from "@/components/EmptyState";
import MapCard from "@/components/MapCard";
import { hindiFor } from "@/components/NeedCard";
import SegmentedBar from "@/components/SegmentedBar";
import QuantityStepper from "@/components/QuantityStepper";
import Toast from "@/components/Toast";
import { getUncovered, type Need, type UncoveredShelter } from "@/lib/api";
import { useClaim } from "@/lib/claiming";
import { plural } from "@/lib/format";
import { usePoll } from "@/lib/poll";
import { fmt, useNeeds } from "@/lib/tonight";
import { getVolunteer, type Volunteer } from "@/lib/volunteer";

type Item = { shelter: UncoveredShelter["shelter"]; needId: string; item: string; itemLabel: string; remaining: number; deadline: string; need?: Need };

const minsLeft = (deadline: string) => Math.floor((Date.parse(deadline) - Date.now()) / 60000);
const chip = (on: boolean) =>
  `press min-h-11 rounded-full border px-4 text-sm ${on ? "border-primary bg-primary/15 font-semibold text-primary" : "border-border-strong"}`;
const pill = "inline-flex items-center gap-1.5 rounded-full border border-danger/40 bg-bg/40 px-3 py-1 text-sm";
const sos = (i: Item) => `Urgent: ${plural(i.remaining, i.itemLabel)} still needed at ${i.shelter.name}, ${i.shelter.area}. Can you help?`;

function UncoveredCard({ i, v, onDone, onShare }: { i: Item; v: Volunteer | null; onDone: (m: string, res: { need: Need }) => void; onShare: (i: Item) => void }) {
  const c = useClaim({ ...i, shelterName: i.shelter.name }, v ?? { id: "", name: "" }, onDone);
  const total = i.need?.total ?? i.remaining;
  const way = i.need?.pending ?? 0;
  const done = i.need?.delivered ?? 0;
  const red = minsLeft(i.deadline) < 60;
  const hi = hindiFor(i.item);
  const join = (txt: string) => (
    <Link prefetch={false} href="/v/" className="press flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-on-primary shadow-[0_0_18px_rgba(242,163,58,0.25)]">
      {txt} <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
  return (
    <article className={`card flex flex-col gap-3 p-4 ${red ? "border-danger shadow-[0_0_22px_rgba(248,113,113,0.2)]" : "border-primary"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="text-lg font-semibold">{i.shelter.name}</h3>
          <span className="text-text-muted">• {i.shelter.area}</span>
        </div>
        <DeadlineChip deadline={i.deadline} label="Deadline" critical />
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="text-lg font-semibold tabular-nums">
          <span className="capitalize">{plural(total, i.itemLabel)}</span>
          {hi && <span lang="hi"> ({hi})</span>}
        </p>
        <p className="tabular-nums text-sm">
          {fmt(way + done)} of {fmt(total)} claimed ({fmt(i.remaining)} needed)
        </p>
      </div>
      <div aria-hidden="true">
        <SegmentedBar delivered={done} pending={way} remaining={i.remaining} />
      </div>
      {i.need?.originalText && <p className="text-sm italic text-text-muted">Caretaker: “{i.need.originalText}”</p>}
      <div className="flex flex-wrap items-center gap-3">
        {v ? (
          <QuantityStepper id={`q-${i.needId}`} value={c.value} max={c.max} onChange={c.setQty} label={i.itemLabel} onClaim={() => c.go()} busy={c.busy} inline>
            <button
              type="button"
              disabled={c.busy || c.max < 1}
              aria-busy={c.busy}
              onClick={() => c.go(c.max)}
              className="press flex h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold capitalize text-on-primary shadow-[0_0_18px_rgba(242,163,58,0.25)] disabled:opacity-50"
            >
              Claim All {plural(c.max, i.itemLabel)} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </QuantityStepper>
        ) : (
          <>
            {join("Join to claim")}
            <span className="tabular-nums text-sm text-text-muted">{fmt(i.remaining)} left</span>
          </>
        )}
        <button type="button" onClick={() => onShare(i)} className="press flex h-11 items-center gap-2 rounded-xl border border-border-strong px-4 sm:ml-auto">
          Share Urgent Need <Share2 size={16} aria-hidden="true" />
        </button>
      </div>
      <p aria-live="polite" className="text-sm text-danger">
        {c.err}
      </p>
    </article>
  );
}

export default function Uncovered() {
  const { data, error, refresh, mutate } = usePoll(getUncovered, 5000, "uncovered");
  const needs = useNeeds();
  const [v, setV] = useState<Volunteer | null>(null);
  const [origin, setOrigin] = useState("");
  const [item, setItem] = useState<string | null>(null);
  const [sort, setSort] = useState<"deadline" | "need">("deadline");
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  useEffect(() => {
    // localStorage and location are client-only
    /* eslint-disable react-hooks/set-state-in-effect */
    setV(getVolunteer());
    setOrigin(location.origin);
  }, []);

  const byId = new Map((needs.data ?? []).map((n) => [n.needId, n]));
  const all: Item[] = (data ?? []).flatMap(({ shelter, needs: ns }) => ns.map((n) => ({ shelter, ...n, need: byId.get(n.needId) })));
  const byItem = new Map<string, { label: string; n: number }>();
  for (const i of all) byItem.set(i.item, { label: i.itemLabel, n: (byItem.get(i.item)?.n ?? 0) + i.remaining });
  const total = all.reduce((a, i) => a + i.remaining, 0);
  const pick = item && byItem.has(item) ? item : null;
  const shown = all.filter((i) => !pick || i.item === pick).sort((a, b) => (sort === "need" ? b.remaining - a.remaining : a.deadline.localeCompare(b.deadline)));
  const areas = [...new Set(all.map((i) => i.shelter.area))];
  const S = new Set(all.map((i) => i.shelter.shelterId)).size;
  const first = all.length ? Math.max(0, Math.min(...all.map((i) => minsLeft(i.deadline)))) : 0;
  const link = `${origin}/uncovered/`;
  const copy = (text: string, ok: string) => (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"))).then(() => setToast(ok), () => setToast("Could not copy. Copy the address from the browser instead."));
  const share = async (i: Item) => {
    const text = sos(i);
    if (navigator.share) await navigator.share({ title: "Kambal Run", text, url: link }).catch(() => {});
    else await copy(`${text} ${link}`, "Link copied. Paste it to share.");
  };
  const done = (m: string, res: { need: Need }) => {
    setToast(m);
    const { needId, remaining } = res.need;
    if (needs.data) needs.mutate(needs.data.map((n) => (n.needId === needId ? res.need : n)));
    if (data) mutate(data.map((s) => ({ ...s, needs: s.needs.map((n) => (n.needId === needId ? { ...n, remaining } : n)).filter((n) => n.remaining > 0) })).filter((s) => s.needs.length));
    refresh();
    needs.refresh();
  };

  return (
    <div className="wide flex flex-col gap-4">
      <div>
        <h1 className="text-[28px] font-bold">Uncovered Tonight</h1>
        <p className="text-text-muted">Shelter requests still waiting for volunteers. Every minute counts as night temperatures drop.</p>
      </div>
      {!data ? (
        <p role="status">{error ? "Couldn't load. Retrying…" : "Loading..."}</p>
      ) : data.length === 0 ? (
        <div role="status">
          <EmptyState icon={PackageCheck} text="Every shelter is covered for tonight." actionLabel="See the board" actionHref="/tonight/" />
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-danger/60 bg-danger/10 p-4 shadow-[0_0_24px_rgba(248,113,113,0.15)]">
              <p className="flex items-center gap-2 text-lg font-semibold">
                <AlertTriangle size={20} aria-hidden="true" className="shrink-0 text-danger" />
                {plural(total, "Items")} uncovered across {plural(S, "Shelters")} • First delivery deadline in {first} {first === 1 ? "minute" : "minutes"}
              </p>
              <ul className="flex flex-wrap gap-2">
                <li className={pill}>Total uncovered: {plural(total, "Items")}</li>
                <li className={pill}>
                  <Store size={14} aria-hidden="true" />
                  Shelters waiting: {S} ({areas.join(", ")})
                </li>
                <li className={pill}>
                  <Timer size={14} aria-hidden="true" />
                  Urgency: {first}m remaining for first shelter
                </li>
              </ul>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={!pick} onClick={() => setItem(null)} className={chip(!pick)}>
                  All Uncovered ({fmt(total)})
                </button>
                {[...byItem].map(([k, x]) => (
                  <button key={k} type="button" aria-pressed={pick === k} onClick={() => setItem(k)} className={chip(pick === k)}>
                    {x.label} ({fmt(x.n)})
                  </button>
                ))}
              </div>
              <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as "deadline" | "need")} className="min-h-11 rounded-full border border-border-strong bg-surface px-3 text-sm">
                <option value="deadline">Deadline (soonest first)</option>
                <option value="need">Most needed</option>
              </select>
            </div>
            <h2 className="text-xl font-semibold">Urgent Uncovered Items</h2>
            {shown.map((i) => (
              <UncoveredCard key={i.needId} i={i} v={v} onDone={done} onShare={share} />
            ))}
          </div>
          <aside className="flex flex-col gap-4">
            <MapCard title="Live Delhi Uncovered Map" rows={all.map((i) => ({ area: i.shelter.area, remaining: i.remaining, deadline: i.deadline, itemLabel: i.itemLabel }))} />
            <section className="card flex flex-col gap-3 p-4">
              <h2 className="font-semibold">How to Claim &amp; Deliver</h2>
              <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-text-muted marker:font-semibold marker:text-primary">
                <li>Claim what you can carry (even a few makes a difference).</li>
                <li>Deliver directly to the shelter before the deadline.</li>
                <li>Mark Delivered in My Runs so the board stays true.</li>
              </ol>
            </section>
            <section className="card flex flex-col gap-3 p-4">
              <h2 className="font-semibold">Spread the Word</h2>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Shelters in Delhi still need warm items tonight. See what is uncovered: ${link}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-border-strong px-4 text-sm"
                >
                  <MessageCircle size={16} aria-hidden="true" /> Share on WhatsApp
                </a>
                <button type="button" onClick={() => copy(link, "SOS link copied.")} className="flex min-h-11 items-center gap-2 rounded-xl border border-border-strong px-4 text-sm">
                  <Copy size={16} aria-hidden="true" /> Copy SOS Link
                </button>
              </div>
            </section>
          </aside>
        </div>
      )}
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}
