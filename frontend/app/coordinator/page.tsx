"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Inbox } from "lucide-react";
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
import type { ClaimStatus, DraftNeed, Shelter, SummaryFacts } from "@/lib/api";
import { plural } from "@/lib/format";
import { usePoll } from "@/lib/poll";

const STORE = "kr-coordinator-key";
const BAD_KEY = "That passcode didn't work.";
const ctl =
  "h-11 w-full rounded-xl border border-border-strong bg-surface px-3";
const btn = "min-h-11 rounded-xl px-4 font-semibold disabled:opacity-50";
const primary = `${btn} bg-primary text-on-primary`;
const secondary = `${btn} border border-border-strong`;

type Draft = {
  draftId: string;
  needs: DraftNeed[];
  questions: string[];
  language: string;
  sent: string; // the text that was read, not the live textarea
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
  onAuth,
  onApproved,
}: {
  k: string;
  onAuth: () => void;
  onApproved: (n: number) => void;
}) {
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
        sent: text,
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
          sent: text,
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

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[28px] font-bold">Intake</h1>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
      <div className="card flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="shelter" className="text-sm text-text-muted">
          Shelter
        </label>
        <select
          id="shelter"
          className={ctl}
          value={shelterId}
          onChange={(e) => setShelterId(e.target.value)}
        >
          {shelters.map((s) => (
            <option key={s.shelterId} value={s.shelterId}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="msg" className="text-sm text-text-muted">
          Caretaker&apos;s message
        </label>
        <textarea
          id="msg"
          rows={5}
          maxLength={2000}
          className="w-full rounded-xl border border-border-strong bg-surface p-3"
          value={text}
          lang={hindi ? "hi" : undefined}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="text-sm tabular-nums text-text-muted">
          {text.length.toLocaleString("en-US")} / 2,000
        </p>
      </div>
      <button
        className={primary}
        disabled={busy || !text.trim() || !shelterId}
        onClick={read}
      >
        {busy && !draft ? "Reading..." : "Read request"}
      </button>
      </div>
      <div role="status" className="sr-only">
        {busy && !draft
          ? "Reading the message…"
          : draft && !draft.manual
            ? `Read ${draft.needs.length} request(s). Check them, then approve.`
            : ""}
      </div>
      {draft && !draft.manual && (
        <section className="card p-4">
          <p className="flex items-center gap-2 text-sm text-text-muted">
            Original message
            <span className="rounded-full border border-border-strong px-2 py-0.5">
              {LANG[draft.language] ?? draft.language[0].toUpperCase() + draft.language.slice(1)}
            </span>
          </p>
          <p
            lang={draft.language === "hindi" || /[\u0900-\u097F]/.test(draft.sent) ? "hi" : undefined}
            className="mt-1 whitespace-pre-wrap"
          >
            {draft.sent}
          </p>
        </section>
      )}
      </div>
      <div
        ref={result}
        tabIndex={-1}
        className="flex flex-col gap-4 outline-none"
      >
        <div role="alert" className="text-danger empty:hidden">
          {error}
        </div>
        {busy && !draft && (
          <div aria-hidden="true" className="flex flex-col gap-3">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-2xl bg-border motion-reduce:animate-none"
              />
            ))}
          </div>
        )}
        {draft && (
          <>
            <QuestionPanel questions={draft.questions} />
            {draft.needs.map((n, i) => (
              <DraftCard
                key={i}
                id={`d${i}`}
                draft={n}
                manual={draft.manual}
                onChange={(x) => setNeed(i, x)}
              />
            ))}
            {draft.manual && draft.needs.length < 10 && (
              <button
                className={secondary}
                onClick={() =>
                  setDraft({ ...draft, needs: [...draft.needs, blank()] })
                }
              >
                Add item
              </button>
            )}
            <div className="flex gap-3">
              <button
                className={primary}
                disabled={busy || !draft.needs.every(valid)}
                onClick={approve}
              >
                Approve
              </button>
              <button
                className={secondary}
                onClick={() => {
                  setDraft(null);
                  setError("");
                }}
              >
                Discard
              </button>
            </div>
          </>
        )}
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

function Board() {
  const { data, error } = usePoll(() => getNeeds());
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

function Coordinator() {
  const v = useSearchParams().get("view");
  const view = v === "board" || v === "summary" ? v : "intake";
  const [key, setKey] = useState<string | null | undefined>(undefined); // undefined until mounted
  const [authError, setAuthError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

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
  return (
    <>
      {key === null ? (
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
        <div className="wide flex flex-col gap-4">
          <nav aria-label="Coordinator" className="flex flex-wrap gap-2">
            {[
              ["Intake", "/coordinator/?view=intake", view === "intake"],
              ["Board", "/coordinator/?view=board", view === "board"],
              ["Summary", "/coordinator/?view=summary", view === "summary"],
              ["Uncovered", "/uncovered/", undefined],
            ].map(([label, href, on]) => {
              const Tag = on === undefined ? Link : "a"; // Uncovered is another page: keep the router link
              return (
                <Tag
                  key={href as string}
                  href={href as string}
                  onClick={on === undefined ? undefined : goView((href as string).split("=")[1])}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-xl border px-4 ${on ? "border-primary bg-primary font-semibold text-on-primary" : "border-border-strong"}`}
                >
                  {label}
                </Tag>
              );
            })}
          </nav>
          {view === "intake" ? (
            <Intake
              k={key}
              onAuth={signOut}
              onApproved={(n) => {
                setToast(`Approved. ${n} request(s) are live.`);
                goView("board")();
              }}
            />
          ) : view === "summary" ? (
            <Summary k={key} onAuth={signOut} />
          ) : (
            <Board />
          )}
        </div>
      )}
      <Toast message={toast} onDone={clearToast} />
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Coordinator />
    </Suspense>
  );
}
