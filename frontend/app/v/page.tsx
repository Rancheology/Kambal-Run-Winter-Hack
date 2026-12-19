"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRight, Box, Check, CheckCircle2, ClipboardList, HandHeart, Heart, PackageOpen, Thermometer, Truck, Zap, type LucideIcon } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import IconTile from "@/components/IconTile";
import MapCard from "@/components/MapCard";
import { hindiFor } from "@/components/NeedCard";
import QuantityStepper from "@/components/QuantityStepper";
import ShelterNeedCard, { itemIcon } from "@/components/ShelterNeedCard";
import Toast from "@/components/Toast";
import { ApiError, delivered, getClaims, type Claim, type Need } from "@/lib/api";
import { useClaim } from "@/lib/claiming";
import { plural } from "@/lib/format";
import { usePoll } from "@/lib/poll";
import { fmt, shelterShort, useNeeds } from "@/lib/tonight";
import { getVolunteer, saveVolunteer, type Volunteer } from "@/lib/volunteer";
import { coldLabel, useWeather } from "@/lib/weather";

// history API instead of the router: a soft navigation fetches RSC files that can 404 and fall back to a racing hard navigation
const goView = (id: string) => (e: React.MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // let the browser open a new tab
  e.preventDefault();
  window.history.pushState(null, "", `/v/?view=${id}`);
};

function Join({ onDone }: { onDone: (v: Volunteer) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="wide">
      <div className="flex max-w-[480px] flex-col gap-4">
        <IconTile icon={HandHeart} />
        <h1 className="text-[28px] font-bold">Join as a volunteer</h1>
        <p className="text-text-muted">Claim what you can carry and bring it to a shelter before the deadline.</p>
        <form
          className="card flex flex-col gap-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) onDone(saveVolunteer(name));
          }}
        >
          <label htmlFor="vname">First name</label>
          <input
            id="vname"
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="given-name"
            className="h-12 rounded-xl border border-border-strong bg-bg px-3"
          />
          <button type="submit" className="press h-12 rounded-xl bg-primary font-semibold text-on-primary">
            Start
          </button>
        </form>
      </div>
    </div>
  );
}

type Res = { claim: Claim; need: Need };

function NeedClaim({ need, v, onDone }: { need: Need; v: Volunteer; onDone: (msg: string, res: Res) => void }) {
  const c = useClaim(need, v, onDone);
  return (
    <ShelterNeedCard need={need}>
      <QuantityStepper id={`q-${need.needId}`} value={c.value} max={c.max} onChange={c.setQty} label={need.itemLabel} onClaim={() => c.go()} busy={c.busy} />
      <p aria-live="polite" className="text-sm text-danger">
        {c.err}
      </p>
    </ShelterNeedCard>
  );
}

function Countdown({ expiresAt }: { expiresAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000));
  return (
    <p className="tabular-nums">
      Window closes in {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </p>
  );
}

function Run({ c, need, v, onDone }: { c: Claim; need: Need; v: Volunteer; onDone: (msg?: string, res?: Res) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const msgRef = useRef<HTMLParagraphElement>(null);
  const hi = hindiFor(need.item);
  const status = ok ? "DELIVERED" : c.status;

  async function go() {
    setBusy(true);
    setMsg("");
    try {
      const res = await delivered(need.needId, c.claimId, v.id);
      setOk(true);
      setMsg(`Delivered. Thank you, ${v.name}.`);
      msgRef.current?.focus(); // the Delivered button is about to go away
      onDone(`Delivered ${plural(c.qty, need.itemLabel)}. Thank you.`, res);
    } catch (e) {
      const notOpen = e instanceof ApiError && e.code === "CLAIM_NOT_OPEN";
      setMsg(notOpen ? e.message : "Could not mark delivered. Try again.");
      if (notOpen) onDone();
    }
    setBusy(false);
  }

  return (
    <article className={`card flex flex-col gap-3 p-4 ${status === "LAPSED" ? "text-text-muted" : ""}`}>
      <div className="flex items-center gap-3">
        <IconTile icon={itemIcon(need.item)} className={status === "LAPSED" ? "border-border text-text-muted" : undefined} />
        <div>
          <h3 className="text-lg font-semibold">
            {plural(c.qty, need.itemLabel)}
            {hi && <span lang="hi"> ({hi})</span>}
          </h3>
          <p className="text-sm text-text-muted">
            {need.shelterName}, {need.shelterArea}
          </p>
        </div>
      </div>
      {status === "CLAIMED" && (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <Countdown expiresAt={c.expiresAt} />
          <button disabled={busy} aria-busy={busy} onClick={go} aria-label={`Delivered: ${plural(c.qty, need.itemLabel)}`} className="press h-12 w-full rounded-xl bg-primary font-semibold text-on-primary shadow-[0_0_18px_rgba(242,163,58,0.25)] disabled:opacity-50">
            Delivered
          </button>
        </div>
      )}
      {status === "DELIVERED" && (
        <p className="flex items-center gap-2 font-semibold text-success">
          <CheckCircle2 size={20} aria-hidden="true" /> Delivered
        </p>
      )}
      {status === "LAPSED" && <p>This run lapsed: the items went back on the board.</p>}
      <p ref={msgRef} tabIndex={-1} aria-live="polite" className={`text-sm ${ok ? "text-success" : "text-danger"}`}>
        {msg}
      </p>
    </article>
  );
}

const Info = ({ icon, tone, title, sub }: { icon: LucideIcon; tone: string; title: string; sub: string }) => (
  <div className="card flex items-center gap-3 p-3">
    <IconTile icon={icon} className={tone} />
    <div className="min-w-0">
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-text-muted">{sub}</p>
    </div>
  </div>
);

const Step = ({ children }: { children: React.ReactNode }) => <li className="text-sm text-text-muted marker:font-semibold marker:text-primary">{children}</li>;

type Run_ = { claim: Claim; need: Need };

function History({ runs }: { runs: Run_[] | null }) {
  const last = [...(runs ?? [])].sort((a, b) => (b.claim.claimedAt ?? "").localeCompare(a.claim.claimedAt ?? "")).slice(0, 3);
  return (
    <section className="card flex flex-col gap-3 p-4">
      <h2 className="font-semibold">Your Runs History</h2>
      {last.length === 0 && <p className="text-sm text-text-muted">{runs ? "Your runs will show here." : "Loading…"}</p>}
      <ul className="flex flex-col gap-2 text-sm">
        {last.map(({ claim: c, need: n }) => {
          const q = plural(c.qty, n.itemLabel);
          const t = c.deliveredAt ? new Date(c.deliveredAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "";
          return c.status === "DELIVERED" ? (
            <li key={c.claimId} className="flex gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-success" />{q} delivered to {shelterShort(n.shelterName)}{t && ` • ${t}`}</li>
          ) : c.status === "LAPSED" ? (
            <li key={c.claimId} className="flex gap-2"><AlertTriangle size={16} aria-hidden="true" className="mt-1 shrink-0 text-warning-text" />1 run lapsed • {q} (returned to board)</li>
          ) : (
            <li key={c.claimId} className="flex gap-2"><Truck size={16} aria-hidden="true" className="mt-1 shrink-0 text-seg-way" />On the way: {q} to {shelterShort(n.shelterName)}</li>
          );
        })}
      </ul>
      <a href="/v/?view=mine" onClick={goView("mine")} className="flex min-h-11 items-center gap-1 font-semibold text-primary">
        View Full History <ArrowRight size={16} aria-hidden="true" />
      </a>
    </section>
  );
}

const chip = (on: boolean) =>
  `press min-h-11 rounded-full border px-4 text-sm ${on ? "border-primary bg-primary/15 font-semibold text-primary" : "border-border-strong"}`;

function Signed({ v, view }: { v: Volunteer; view: string | null }) {
  const needs = useNeeds();
  const runs = usePoll(() => getClaims(v.id), 5000, `claims:${v.id}`);
  const w = useWeather();
  const [item, setItem] = useState<string | null>(null);
  const [sort, setSort] = useState<"deadline" | "need">("deadline");
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  // Show the server's answer to a claim or Delivered now; the refresh below still confirms it.
  const apply = (res?: Res) => {
    if (res && needs.data) needs.mutate(needs.data.map((n) => (n.needId === res.need.needId ? res.need : n)));
    if (res && runs.data) runs.mutate(runs.data.some((r) => r.claim.claimId === res.claim.claimId) ? runs.data.map((r) => (r.claim.claimId === res.claim.claimId ? res : r)) : [...runs.data, res]);
  };

  const open = needs.data?.filter((n) => n.remaining > 0);
  const byItem = new Map<string, { label: string; n: number }>();
  for (const n of open ?? []) byItem.set(n.item, { label: n.itemLabel, n: (byItem.get(n.item)?.n ?? 0) + n.remaining });
  const left = [...byItem.values()].reduce((a, x) => a + x.n, 0);
  const pick = item && byItem.has(item) ? item : null;
  const shown = (open ?? [])
    .filter((n) => !pick || n.item === pick)
    .sort((a, b) => (sort === "need" ? b.remaining - a.remaining : a.deadline.localeCompare(b.deadline)));

  const mine = runs.data ?? [];
  const done = mine.filter((r) => r.claim.status === "DELIVERED");
  const lapsed = mine.filter((r) => r.claim.status === "LAPSED").length;
  const active = mine.filter((r) => r.claim.status === "CLAIMED").length;
  const qty = done.reduce((a, r) => a + r.claim.qty, 0);
  const labels = new Set(done.map((r) => r.need.itemLabel));
  const loading = (s: string) => (needs.data ? s : "Loading…");

  const tab = (id: string, label: string) => (
    <a
      href={`/v/?view=${id}`}
      onClick={goView(id)}
      aria-current={view === id ? "page" : undefined}
      className={`press flex min-h-11 items-center justify-center rounded-full px-4 text-center ${view === id ? "bg-primary font-semibold text-on-primary shadow-[0_0_18px_rgba(242,163,58,0.55)]" : "text-text-muted"}`}
    >
      {label}
    </a>
  );
  return (
    <div className="wide flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-bold">
          Hi, {v.name} <span aria-hidden="true">👋</span>
        </h1>
        <p className="text-text-muted">{w ? `Delhi is ${Math.round(w.tempC)}°C tonight. Thank you for helping keep shelters warm.` : "Thank you for helping keep shelters warm tonight."}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Info icon={Heart} tone="border-danger/30 bg-danger/10 text-danger" title="Your Impact" sub={`${plural(qty, labels.size === 1 ? [...labels][0] : "Items")} delivered • ${mine.some((r) => r.claim.status !== "LAPSED") ? plural(mine.filter((r) => r.claim.status !== "LAPSED").length, "Runs") : "Ready to claim"}`} />
        <Info icon={Thermometer} tone="border-sky-400/30 bg-sky-400/10 text-sky-300" title="Current Temperature" sub={w ? `${Math.round(w.tempC)}°C • ${coldLabel(w.tempC)}` : "Unavailable"} />
        <Info icon={Zap} tone="border-success/30 bg-success/10 text-success" title="Active Runs" sub={`${active} active • Ready to claim`} />
        <Info icon={Box} tone="border-primary/30 bg-primary/10 text-primary" title="Open Shelter Needs" sub={loading(`${plural(left, "Items")} needed tonight across Delhi`)} />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Volunteer views" className="flex flex-wrap gap-1 rounded-3xl border border-border bg-surface p-1 sm:rounded-full">
              {tab("needs", `Open Needs (${fmt(left)} available)`)}
              {tab("mine", `My Runs (${done.length} delivered • ${lapsed} lapsed)`)}
            </nav>
            {view === "needs" && open && open.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" aria-pressed={!pick} onClick={() => setItem(null)} className={chip(!pick)}>
                  All Items ({fmt(left)})
                </button>
                {[...byItem].map(([k, x]) => (
                  <button key={k} type="button" aria-pressed={pick === k} onClick={() => setItem(k)} className={chip(pick === k)}>
                    {x.label} ({fmt(x.n)})
                  </button>
                ))}
                <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as "deadline" | "need")} className="min-h-11 rounded-full border border-border-strong bg-surface px-3 text-sm">
                  <option value="deadline">Sort: Deadline</option>
                  <option value="need">Sort: Most needed</option>
                </select>
              </div>
            )}
          </div>
          {view === "needs" && (
            <>
              <h2 className="text-xl font-semibold">Available Shelter Needs</h2>
              <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                {needs.error != null && !needs.data && <p className="col-span-full">Could not load requests. Trying again.</p>}
                {open?.length === 0 && (
                  <EmptyState icon={PackageOpen} text="No open requests right now. Check back soon." actionLabel="My runs" actionHref="/v/?view=mine" onAction={goView("mine")} />
                )}
                {shown.map((n) => (
                  <NeedClaim
                    key={n.needId}
                    need={n}
                    v={v}
                    onDone={(m, res) => {
                      setToast(m);
                      apply(res);
                      needs.refresh();
                      runs.refresh();
                    }}
                  />
                ))}
              </div>
            </>
          )}
          {view === "mine" && (
            <>
            <h2 className="text-xl font-semibold">Your Runs</h2>
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              {runs.error != null && !runs.data && <p className="col-span-full">Could not load your runs. Trying again.</p>}
              {runs.data?.length === 0 && (
                <EmptyState icon={ClipboardList} text="You haven't taken anything yet." actionLabel="See open needs" actionHref="/v/?view=needs" onAction={goView("needs")} />
              )}
              {runs.data?.map(({ claim: c, need }) => (
                <Run
                  key={c.claimId}
                  c={c}
                  need={need}
                  v={v}
                  onDone={(m, res) => {
                    if (m) setToast(m);
                    apply(res);
                    runs.refresh();
                    needs.refresh();
                  }}
                />
              ))}
            </div>
            </>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <MapCard title="Live Shelter Map" rows={(needs.data ?? []).map((n) => ({ area: n.shelterArea, remaining: n.remaining, deadline: n.deadline, itemLabel: n.itemLabel }))} />
          <History runs={runs.data} />
          <section className="card flex flex-col gap-3 p-4">
            <h2 className="font-semibold">Volunteer Guide</h2>
            <ol className="flex list-decimal flex-col gap-1 pl-5">
              <Step>Claim what you can carry.</Step>
              <Step>Deliver to the shelter before the deadline.</Step>
              <Step>Mark Delivered in My Runs.</Step>
            </ol>
          </section>
        </aside>
      </div>
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}

function Volunteer_() {
  const view = useSearchParams().get("view");
  // localStorage is client-only: render nothing until this effect has read it (also avoids a hydration mismatch).
  // useSyncExternalStore was tried first but could stay on its server snapshot after a hard-nav hydration.
  const [v, setV] = useState<Volunteer | null | undefined>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setV(getVolunteer()), []);
  useEffect(() => {
    if (v && view !== "needs" && view !== "mine") window.history.replaceState(null, "", "/v/?view=needs");
  }, [v, view]);

  if (v === undefined) return null;
  if (!v) return <Join onDone={setV} />;
  return <Signed v={v} view={view} />;
}

export default function Page() {
  return (
    <Suspense>
      <Volunteer_ />
    </Suspense>
  );
}
