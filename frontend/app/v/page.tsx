"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ClipboardList, PackageOpen } from "lucide-react";
import EmptyState from "@/components/EmptyState";
import NeedCard, { hindiFor } from "@/components/NeedCard";
import QuantityStepper from "@/components/QuantityStepper";
import Toast from "@/components/Toast";
import { ApiError, claim, delivered, getClaims, getNeeds, type Claim, type Need } from "@/lib/api";
import { plural } from "@/lib/format";
import { usePoll } from "@/lib/poll";
import { getVolunteer, saveVolunteer, type Volunteer } from "@/lib/volunteer";

// history API instead of the router: a soft navigation fetches RSC files that can 404 and fall back to a racing hard navigation
const goView = (id: string) => (e: React.MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // let the browser open a new tab
  e.preventDefault();
  window.history.pushState(null, "", `/v/?view=${id}`);
};

const first = (remaining: number) => Math.min(10, remaining);

function Join({ onDone }: { onDone: (v: Volunteer) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="wide">
    <div className="flex max-w-[480px] flex-col gap-4">
      <h1 className="text-[28px] font-bold">Join as a volunteer</h1>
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
        className="h-12 rounded-xl border border-border-strong bg-surface px-3"
      />
      <button type="submit" className="h-12 rounded-xl bg-primary font-semibold text-on-primary">
        Start
      </button>
      </form>
    </div>
    </div>
  );
}

function NeedClaim({ need, v, onDone }: { need: Need; v: Volunteer; onDone: (msg: string) => void }) {
  const [qty, setQty] = useState(first(need.remaining));
  // server's "remaining" after a 409; ignored once the poll reports a different remaining
  const [stale, setStale] = useState<{ left: number; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const max = stale && stale.at === need.remaining ? Math.min(stale.left, need.remaining) : need.remaining;
  const value = Math.min(qty, Math.max(max, 1));

  async function go() {
    setBusy(true);
    setErr("");
    try {
      await claim(need.needId, v.id, v.name, value);
      onDone(`You're bringing ${plural(value, need.itemLabel)} to ${need.shelterName}. Thank you, ${v.name}.`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "NOT_ENOUGH_LEFT") {
        const r = e.detail.remaining ?? 0;
        setStale({ left: r, at: need.remaining });
        setQty(first(r));
        setErr(r > 0 ? `Only ${r} left now` : "All taken now");
      } else setErr("Could not claim. Try again.");
    }
    setBusy(false);
  }

  return (
    <NeedCard need={need}>
      <QuantityStepper id={`q-${need.needId}`} value={value} max={max} onChange={setQty} label={need.itemLabel} onClaim={go} busy={busy} />
      <p aria-live="polite" className="text-sm text-danger">
        {err}
      </p>
    </NeedCard>
  );
}

function Needs({ v }: { v: Volunteer }) {
  const { data, error, refresh } = usePoll(() => getNeeds());
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const open = data?.filter((n) => n.remaining > 0);
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      {error != null && !data && <p className="col-span-full">Could not load requests. Trying again.</p>}
      {open?.length === 0 && (
        <EmptyState icon={PackageOpen} text="No open requests right now. Check back soon." actionLabel="My runs" actionHref="/v/?view=mine" onAction={goView("mine")} />
      )}
      {open?.map((n) => (
        <NeedClaim
          key={n.needId}
          need={n}
          v={v}
          onDone={(m) => {
            setToast(m);
            refresh();
          }}
        />
      ))}
      <Toast message={toast} onDone={clearToast} />
    </div>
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

function Run({ c, need, v, onDone }: { c: Claim; need: Need; v: Volunteer; onDone: (msg?: string) => void }) {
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
      await delivered(need.needId, c.claimId, v.id);
      setOk(true);
      setMsg(`Delivered. Thank you, ${v.name}.`);
      msgRef.current?.focus(); // the Delivered button is about to go away
      onDone(`Delivered ${plural(c.qty, need.itemLabel)}. Thank you.`);
    } catch (e) {
      const notOpen = e instanceof ApiError && e.code === "CLAIM_NOT_OPEN";
      setMsg(notOpen ? e.message : "Could not mark delivered. Try again.");
      if (notOpen) onDone();
    }
    setBusy(false);
  }

  return (
    <article className={`card p-4 ${status === "LAPSED" ? "text-text-muted" : ""}`}>
      <h2 className="text-lg font-semibold">
        {plural(c.qty, need.itemLabel)}
        {hi && <span lang="hi"> ({hi})</span>}
      </h2>
      <p className="text-sm text-text-muted">
        {need.shelterName}, {need.shelterArea}
      </p>
      {status === "CLAIMED" && (
        <div className="mt-3 flex flex-col gap-3">
          <Countdown expiresAt={c.expiresAt} />
          <button disabled={busy} onClick={go} aria-label={`Delivered: ${plural(c.qty, need.itemLabel)}`} className="h-12 w-full rounded-xl bg-primary font-semibold text-on-primary disabled:opacity-50">
            Delivered
          </button>
        </div>
      )}
      {status === "DELIVERED" && (
        <p className="mt-3 flex items-center gap-2 font-semibold text-success">
          <CheckCircle2 size={20} aria-hidden="true" /> Delivered
        </p>
      )}
      {status === "LAPSED" && <p className="mt-3">This run lapsed: the items went back on the board.</p>}
      <p ref={msgRef} tabIndex={-1} aria-live="polite" className={`mt-2 text-sm ${ok ? "text-success" : "text-danger"}`}>
        {msg}
      </p>
    </article>
  );
}

function Mine({ v }: { v: Volunteer }) {
  const { data, error, refresh } = usePoll(() => getClaims(v.id));
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      {error != null && !data && <p className="col-span-full">Could not load your runs. Trying again.</p>}
      {data?.length === 0 && (
        <EmptyState icon={ClipboardList} text="You haven't taken anything yet." actionLabel="See open needs" actionHref="/v/?view=needs" onAction={goView("needs")} />
      )}
      {data?.map(({ claim: c, need }) => (
        <Run
          key={c.claimId}
          c={c}
          need={need}
          v={v}
          onDone={(m) => {
            if (m) setToast(m);
            refresh();
          }}
        />
      ))}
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

  const tab = (id: string, label: string) => (
    <a
      href={`/v/?view=${id}`}
      onClick={goView(id)}
      aria-current={view === id ? "page" : undefined}
      className={`flex min-h-11 flex-1 items-center justify-center rounded-xl border ${view === id ? "border-primary bg-primary font-semibold text-on-primary" : "border-border-strong"}`}
    >
      {label}
    </a>
  );
  return (
    <div className="wide flex flex-col gap-4">
      <h1 className="text-[28px] font-bold">Hi, {v.name}</h1>
      <nav aria-label="Volunteer views" className="flex gap-2">
        {tab("needs", "Open needs")}
        {tab("mine", "My runs")}
      </nav>
      {view === "needs" && <Needs v={v} />}
      {view === "mine" && <Mine v={v} />}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Volunteer_ />
    </Suspense>
  );
}
