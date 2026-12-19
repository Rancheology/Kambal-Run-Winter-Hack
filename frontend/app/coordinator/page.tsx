"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Inbox, RefreshCw, Thermometer, Clock, ArrowRight, Trash2, RotateCw } from "lucide-react";
import DraftCard from "@/components/DraftCard";
import EmptyState from "@/components/EmptyState";
import NeedCard from "@/components/NeedCard";
import QuestionPanel from "@/components/QuestionPanel";
import Toast from "@/components/Toast";
import {
  ApiError,
  approveNeeds,
  getNeeds,
  getShelters,
  intake,
  summary,
} from "@/lib/api";
import type { ClaimStatus, DraftNeed, Need, Shelter, SummaryFacts } from "@/lib/api";
import { plural } from "@/lib/format";
import { usePoll } from "@/lib/poll";
import { shelterShort, shelterTitle } from "@/lib/tonight";
import { coldLabel, useWeather } from "@/lib/weather";

const STORE = "kr-coordinator-key";
const BAD_KEY = "That passcode didn't work.";
const ctl =
  "h-11 w-full rounded-xl border border-border-strong bg-surface px-3";
const btn = "min-h-11 rounded-xl px-4 font-semibold disabled:opacity-50";
const primary = `${btn} bg-primary text-on-primary`;
const secondary = `${btn} border border-border-strong`;
const ist = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

type Draft = {
  draftId: string;
  needs: DraftNeed[];
  questions: string[];
  language: string;
  manual?: boolean;
};

const blank = (): DraftNeed => ({
  item: "other",
  itemLabel: "",
  quantity: null,
  forWhom: null,
  deadline: "",
  confidence: "low",
});
// history API instead of the router: a soft navigation fetches RSC files that can 404 and fall back to a racing hard navigation
const goView = (id: string) => (e?: React.MouseEvent) => {
  if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) return; // let the browser open a new tab
  e?.preventDefault();
  window.history.pushState(null, "", `/coordinator/?view=${id}`);
};
const valid = (n: DraftNeed) =>
  n.itemLabel.trim() !== "" &&
  n.deadline != null && n.deadline !== "" &&
  Number.isInteger(n.quantity) &&
  n.quantity! >= 1 &&
  n.quantity! <= 500;
const LANG: Record<string, string> = {
  english: "English",
  hindi: "Hindi",
  hinglish: "Hinglish",
};

function Passcode({
  error,
  onKey,
}: {
  error: string;
  onKey: (k: string) => void;
}) {
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState(error);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      // The API checks the key before the body: 401 = wrong key, 400 (bad body) = key accepted.
      await approveNeeds(value, "", []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) onKey(value);
      else
        setMsg(
          err instanceof ApiError && err.status === 401
            ? BAD_KEY
            : "Couldn't check the passcode. Try again.",
        );
    }
    setBusy(false);
  }
  return (
    <div className="wide">
    <div className="flex max-w-[480px] flex-col gap-4">
    <h1 className="text-[28px] font-bold">Coordinator</h1>
    <form onSubmit={submit} className="card flex flex-col gap-3 p-4">
      <label htmlFor="passcode" className="text-sm text-text-muted">
        Coordinator passcode
      </label>
      <input
        id="passcode"
        type="password"
        className={ctl}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <p role="alert" className="text-danger">
        {msg}
      </p>
      <button className={primary} disabled={busy || !value}>
        Continue
      </button>
    </form>
    </div>
    </div>
  );
}

function Intake({
  k,
  needs,
  onAuth,
  onApproved,
}: {
  k: string;
  needs: Need[] | null;
  onAuth: () => void;
  onApproved: (n: number) => void;
}) {
  const weather = useWeather();
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [shelterId, setShelterId] = useState("");
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(0); // bumped when a read finishes, to move focus
  const result = useRef<HTMLDivElement>(null);

  // The Read button disables while reading, which drops focus; put it on the result.
  useEffect(() => {
    if (done) result.current?.focus();
  }, [done]);

  useEffect(() => {
    getShelters()
      .then((s) => {
        setShelters(s);
        setShelterId((cur) => cur || s[0]?.shelterId || "");
      })
      .catch(() => setError("Couldn't load the shelters. Reload the page."));
  }, []);

  function fail(e: unknown) {
    if (e instanceof ApiError && e.status === 401) return onAuth();
    setError(
      e instanceof ApiError ? e.message : "Something went wrong. Try again.",
    );
  }

  async function read() {
    setBusy(true);
    setError("");
    setDraft(null);
    try {
      const r = await intake(k, shelterId, text);
      setDraft({
        draftId: r.draftId,
        needs: r.needs,
        questions: r.questions,
        language: r.language,
      });
    } catch (e) {
      if (
        e instanceof ApiError &&
        e.status === 422 &&
        e.code === "CANNOT_READ" &&
        e.detail.draftId
      ) {
        setDraft({
          draftId: e.detail.draftId,
          needs: [blank()],
          questions: [],
          language: "",
          manual: true,
        });
        setError("Couldn't read this message. Fill it in by hand.");
      } else fail(e);
    }
    setBusy(false);
    setDone((n) => n + 1);
  }

  async function approve() {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const needs = draft.needs.map((n) => ({
        item: n.item,
        itemLabel: n.itemLabel.trim(),
        quantity: n.quantity!,
        forWhom: n.forWhom,
        deadline: n.deadline!,
      }));
      await approveNeeds(k, draft.draftId, needs);
      onApproved(needs.length);
    } catch (e) {
      fail(e);
    }
    setBusy(false);
  }

  const setNeed = (i: number, n: DraftNeed) =>
    setDraft(
      (d) => d && { ...d, needs: d.needs.map((o, j) => (j === i ? n : o)) },
    );
  const hindi = draft?.language === "hindi" || /[\u0900-\u097F]/.test(text);

  const all = needs ?? [];
  const mineOf = (id: string) => all.filter((n) => n.shelterId === id);
  const sel = shelters.find((x) => x.shelterId === shelterId);
  const mine = mineOf(shelterId);
  const sum = (key: "delivered" | "pending" | "remaining") => mine.reduce((a, n) => a + n[key], 0);
  const claims = all.flatMap((n) => Object.values(n.claims ?? {}));
  const uncovered = all.reduce((a, n) => a + n.remaining, 0);
  const lang = draft && !draft.manual ? (LANG[draft.language] ?? draft.language[0].toUpperCase() + draft.language.slice(1)) : "";
  const metric = (label: string, value: string, color: string) => (
    <div className="flex justify-between gap-2">
      <dt className="text-text-muted">{label}</dt>
      <dd className={`font-semibold tabular-nums ${color}`}>{value}</dd>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="sr-only">Intake</h1>
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[17rem_minmax(0,1fr)_19rem]">
        <div className="card flex flex-col xl:order-2">
          <h2 className="border-b border-border px-4 py-3 font-semibold">Request Verification &amp; AI Extraction</h2>
          <div className="flex flex-col gap-4 p-4">
            <p className="text-lg font-semibold">{sel ? shelterTitle(sel.name, sel.area).title : "\u00a0"}</p>
            <div className="flex flex-col gap-1">
              <label htmlFor="shelter" className="text-sm text-text-muted">
                Shelter
              </label>
              <select id="shelter" className={ctl} value={shelterId} onChange={(e) => setShelterId(e.target.value)}>
                {shelters.map((s) => (
                  <option key={s.shelterId} value={s.shelterId}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="msg" className="text-sm text-text-muted">
                {lang ? `Original Message (${lang})` : "Caretaker's message"}
              </label>
              <textarea
                id="msg"
                rows={4}
                maxLength={2000}
                className="w-full rounded-xl border border-border-strong bg-surface p-3"
                value={text}
                lang={hindi ? "hi" : undefined}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-text-muted">
                <span>{draft && !draft.manual ? "Transcribed & parsed by Amazon Bedrock Nova" : ""}</span>
                <span className="flex items-center gap-3">
                  <span className="tabular-nums">{text.length.toLocaleString("en-US")} / 2,000</span>
                  {draft && !draft.manual && (
                    <button className="flex min-h-11 items-center gap-1 font-semibold text-primary" disabled={busy || !text.trim()} onClick={read}>
                      Re-parse Request <RotateCw size={14} aria-hidden="true" />
                    </button>
                  )}
                </span>
              </div>
            </div>
            {!(draft && !draft.manual) && (
              <button className={`${primary} self-start`} disabled={busy || !text.trim() || !shelterId} onClick={read}>
                {busy && !draft ? "Reading..." : "Read request"}
              </button>
            )}
            <div role="status" className="sr-only">
              {busy && !draft
                ? "Reading the message…"
                : draft && !draft.manual
                  ? `Read ${draft.needs.length} request(s). Check them, then approve.`
                  : ""}
            </div>
            <div ref={result} tabIndex={-1} className="flex flex-col gap-4 outline-none">
              <div role="alert" className="text-danger empty:hidden">
                {error}
              </div>
              {busy && !draft && (
                <div aria-hidden="true" className="grid gap-3 md:grid-cols-2">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-56 animate-pulse rounded-2xl bg-border motion-reduce:animate-none" />
                  ))}
                </div>
              )}
              {draft && (
                <>
                  <QuestionPanel questions={draft.questions} />
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {draft.needs.map((n, i) => (
                      <DraftCard key={i} id={`d${i}`} n={i + 1} draft={n} manual={draft.manual} onChange={(x) => setNeed(i, x)} />
                    ))}
                  </div>
                  {draft.manual && draft.needs.length < 10 && (
                    <button className={`${secondary} self-start`} onClick={() => setDraft({ ...draft, needs: [...draft.needs, blank()] })}>
                      Add item
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          {draft && (
            <div className="flex flex-wrap justify-between gap-3 border-t border-border px-4 py-3">
              <button
                className={`${btn} flex items-center gap-2 border border-danger text-danger`}
                onClick={() => {
                  setDraft(null);
                  setError("");
                }}
              >
                <Trash2 size={16} aria-hidden="true" /> Discard Request
              </button>
              <button className={`${primary} flex items-center gap-2`} disabled={busy || !draft.needs.every(valid)} onClick={approve}>
                Approve &amp; Post to Volunteer Board <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <div className="card flex flex-col gap-3 p-4 xl:order-1">
          <h2 className="font-semibold">Shelters tonight ({shelters.length})</h2>
          {shelters.map((s) => {
            const m = mineOf(s.shelterId);
            const by = new Map<string, number>();
            m.forEach((n) => by.set(n.itemLabel, (by.get(n.itemLabel) ?? 0) + n.total));
            const last = m.map((n) => n.createdAt).sort().at(-1);
            const on = s.shelterId === shelterId;
            return (
              <button
                key={s.shelterId}
                aria-pressed={on}
                onClick={() => setShelterId(s.shelterId)}
                className={`flex min-h-11 flex-col gap-1 rounded-xl border bg-bg/40 p-3 text-left ${on ? "border-primary shadow-[0_0_18px_rgba(242,163,58,0.3)]" : "border-border"}`}
              >
                <span className="font-semibold">
                  {shelterShort(s.name)} • {s.area}
                </span>
                <span className="text-sm">
                  {m.length ? [...by].map(([l, q]) => plural(q, l)).join(", ") : "No request yet"}
                </span>
                {last && <span className="text-xs text-text-muted">Latest request {ist(last)}</span>}
                <span
                  className={`mt-1 w-fit rounded-full border px-2 py-0.5 text-xs ${m.length ? "border-success/50 bg-success/10 text-success" : "border-border-strong text-text-muted"}`}
                >
                  {m.length ? "Live on board" : "Awaiting message"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-4 xl:order-3">
          <div className="card flex flex-col gap-3 p-4">
            <h2 className="font-semibold">{sel ? `${shelterShort(sel.name)} Context` : "Shelter Context"}</h2>
            {weather && (
              <p className="flex items-start gap-2 text-sm">
                <Thermometer size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-text-muted" />
                <span>
                  <span className="block text-text-muted">Temperature</span>
                  {Math.round(weather.tempC)}°C ({coldLabel(Math.round(weather.tempC))})
                </span>
              </p>
            )}
            <p className="flex items-start gap-2 text-sm">
              <Clock size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-text-muted" />
              <span>
                <span className="block text-text-muted">Current tonight</span>
                {mine.length
                  ? `${sum("delivered").toLocaleString("en-IN")} delivered, ${sum("pending").toLocaleString("en-IN")} en route, ${sum("remaining").toLocaleString("en-IN")} remaining`
                  : "No request yet"}
              </span>
            </p>
          </div>
          <div className="card flex flex-col gap-3 p-4">
            <h2 className="font-semibold">Live Coordinator Metrics</h2>
            <dl className="flex flex-col gap-2 text-sm">
              {metric("Approved tonight", plural(all.length, "requests"), "text-primary")}
              {metric("On Volunteer Board", plural(claims.filter((c) => c.status === "CLAIMED").length, "active runs"), "text-seg-way")}
              {metric("Uncovered Needs", plural(uncovered, "items"), "text-seg-needed")}
            </dl>
            <button onClick={() => goView("board")()} className="flex min-h-11 items-center gap-2 border-t border-border pt-3 font-semibold text-primary">
              View Live Shelter Board <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const STATUS: Record<ClaimStatus, string> = {
  CLAIMED: "On the way",
  DELIVERED: "Delivered",
  LAPSED: "Lapsed",
};

function Board({ data, error }: { data: Need[] | null; error: unknown }) {
  if (!data)
    return (
      <p role="status">{error ? "Couldn't load. Retrying…" : "Loading..."}</p>
    );
  if (data.length === 0)
    return (
      <EmptyState
        icon={Inbox}
        text="No requests yet tonight. Paste one to start."
        actionLabel="Go to intake"
        actionHref="/coordinator/?view=intake"
        onAction={goView("intake")}
      />
    );
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] font-bold">Board</h1>
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      {data.map((need) => {
        const claims = Object.values(need.claims).sort((a, b) =>
          b.claimedAt.localeCompare(a.claimedAt),
        );
        return (
          <NeedCard key={need.needId} need={need}>
            {claims.length > 0 && (
              <ul className="flex flex-col gap-1 border-t border-border pt-2">
                {claims.map((c) => (
                  <li key={c.claimId} className="flex justify-between gap-2">
                    <span>
                      {c.volunteerName}, {plural(c.qty, need.itemLabel)}
                    </span>
                    <span className="text-text-muted">{STATUS[c.status]}</span>
                  </li>
                ))}
              </ul>
            )}
          </NeedCard>
        );
      })}
      </div>
    </div>
  );
}

function Summary({ k, onAuth }: { k: string; onAuth: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [res, setRes] = useState<{ text: string; facts: SummaryFacts } | null>(
    null,
  );
  const [done, setDone] = useState(0); // bumped when a write finishes, to move focus
  const result = useRef<HTMLDivElement>(null);

  // The button disables while writing, which drops focus; put it on the result.
  useEffect(() => {
    if (done) result.current?.focus();
  }, [done]);

  async function write() {
    setBusy(true);
    setError("");
    try {
      setRes(await summary(k));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return onAuth();
      setError("Couldn't write the summary. Try again.");
    }
    setBusy(false);
    setDone((n) => n + 1);
  }

  const f = res?.facts;
  const rows: [string, number][] = f
    ? [
        ["Shelters served", f.sheltersServed],
        ...Object.entries(f.itemsDelivered).map(
          ([label, n]): [string, number] => [`${label} delivered`, n],
        ),
        ["Requests fully covered", f.requestsCovered],
        ["Claims that lapsed", f.claimsLapsed],
        ["Requests missed", f.requestsMissed],
      ]
    : [];
  return (
    <div className="flex max-w-[720px] flex-col gap-4">
      <h1 className="text-[28px] font-bold">Summary</h1>
      <button className={`${primary} self-start`} disabled={busy} onClick={write}>
        Write tonight’s summary
      </button>
      <div role="status">
        {busy && (
          <span className="flex items-center gap-2 text-text-muted">
            <span
              aria-hidden="true"
              className="size-5 animate-spin rounded-full border-2 border-border-strong border-t-primary"
            />
            Writing…
          </span>
        )}
      </div>
      <div
        ref={result}
        tabIndex={-1}
        className="flex flex-col gap-4 outline-none"
      >
        <div role="alert" className="text-danger">
          {error}
        </div>
        {res && (
          <div className="card flex flex-col gap-4 p-4">
            <p className="whitespace-pre-wrap">{res.text}</p>
            <table className="w-full border-collapse text-left">
              <caption className="pb-2 text-left text-sm text-text-muted">
                The numbers behind tonight’s summary
              </caption>
              <tbody>
                {rows.map(([label, n]) => (
                  <tr key={label} className="border-t border-border">
                    <th scope="row" className="py-2 pr-4 font-normal">
                      {label}
                    </th>
                    <td className="py-2 tabular-nums">{n.toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Authed({ k, view, onAuth }: { k: string; view: string; onAuth: () => void }) {
  const { data, error, refresh } = usePoll(getNeeds);
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const active = data?.filter((n) => n.remaining > 0).length;
  const tabs: [string, string, boolean | undefined][] = [
    ["Intake", "/coordinator/?view=intake", view === "intake"],
    [`Board${active === undefined ? "" : ` (${active} active)`}`, "/coordinator/?view=board", view === "board"],
    ["Summary", "/coordinator/?view=summary", view === "summary"],
    ["Uncovered", "/uncovered/", undefined],
  ];
  return (
    <div className="wide flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Coordinator" className="flex flex-wrap gap-2">
          {tabs.map(([label, href, on]) => {
            const Tag = on === undefined ? Link : "a"; // Uncovered is another page: keep the router link
            return (
              <Tag
                key={href}
                href={href}
                onClick={on === undefined ? undefined : goView(href.split("=")[1])}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-full border px-4 ${on ? "border-primary bg-primary font-semibold text-on-primary" : "border-border-strong"}`}
              >
                {label}
              </Tag>
            );
          })}
        </nav>
        <button className={`${secondary} flex items-center gap-2`} onClick={refresh}>
          <RefreshCw size={16} aria-hidden="true" /> Live Refresh
        </button>
      </div>
      {view === "intake" ? (
        <Intake
          k={k}
          needs={data}
          onAuth={onAuth}
          onApproved={(n) => {
            setToast(`Approved. ${n} request(s) are live.`);
            refresh();
            goView("board")();
          }}
        />
      ) : view === "summary" ? (
        <Summary k={k} onAuth={onAuth} />
      ) : (
        <Board data={data} error={error} />
      )}
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}

function Coordinator() {
  const v = useSearchParams().get("view");
  const view = v === "board" || v === "summary" ? v : "intake";
  const [key, setKey] = useState<string | null | undefined>(undefined); // undefined until mounted
  const [authError, setAuthError] = useState("");

  // sessionStorage exists only on the client, so read it after mount.
  useEffect(() => {
    queueMicrotask(() => setKey(sessionStorage.getItem(STORE)));
  }, []);

  const signOut = () => {
    sessionStorage.removeItem(STORE);
    setKey(null);
    setAuthError(BAD_KEY);
  };

  if (key === undefined) return null;
  return key === null ? (
    <Passcode
      error={authError}
      onKey={(k) => {
        sessionStorage.setItem(STORE, k);
        setKey(k);
        setAuthError("");
        goView("intake")();
      }}
    />
  ) : (
    <Authed k={key} view={view} onAuth={signOut} />
  );
}

export default function Page() {
  return (
    <Suspense>
      <Coordinator />
    </Suspense>
  );
}
