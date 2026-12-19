// Kambal Run demo capture. Usage: npx tsx capture.ts warmup | all | beat1 | beat2 | beat3 | beat4
// Env: BASE_URL, API_URL, CLIPS_DIR, MOCK=1 (fake API on https://api.test), MOCK_LAPSE_SEC. The passcode is read from .secrets/, never printed.
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { mockApi } from "./mock.ts";

const MOCK = process.env.MOCK === "1";
const BASE = (process.env.BASE_URL ?? "https://main.d1cdsx4i5fok61.amplifyapp.com").replace(/\/$/, "");
const API = MOCK ? "https://api.test" : (process.env.API_URL ?? "https://kbywwelx66.execute-api.ap-southeast-2.amazonaws.com").replace(/\/$/, "");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLIPS = process.env.CLIPS_DIR ?? path.resolve(HERE, "../clips");
// Safety: a mock run must never reach live, and a live run only talks to an API Gateway URL.
if (MOCK && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(BASE)) throw new Error("MOCK=1 needs BASE_URL on http://localhost or http://127.0.0.1, got " + BASE);
if (!MOCK && !/^https:\/\/[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com$/.test(API)) throw new Error("API_URL must be an execute-api URL");
const LAPSE_WAIT = MOCK ? 40_000 : 200_000; // live window is 120 s
const PASTE = "aaj raat 20 kambal chahiye, 8 baje tak";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const passcode = () => (MOCK ? "mock-key" : fs.readFileSync(path.resolve(HERE, "../../.secrets/coordinator-passcode.txt"), "utf8").trim());

type Res = { status: number; body: any };
async function api(method: string, p: string, body?: unknown, key?: string): Promise<Res> {
  if (MOCK) { const u = new URL(API + p); return mockApi(method, u.pathname, u.searchParams, body, key); }
  const r = await fetch(API + p, { method, headers: { ...(body ? { "content-type": "application/json" } : {}), ...(key ? { "x-coordinator-key": key } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const get = async (p: string) => { const t = Date.now(); const r = await api("GET", p); if (r.status !== 200) throw new Error(`GET ${p} -> ${r.status}`); return { ms: Date.now() - t, body: r.body }; };

async function warmup(n = 5) {
  for (const p of ["/shelters", "/needs", "/uncovered", "/weather", `/claims?volunteer=${crypto.randomUUID()}`]) {
    const ms: number[] = [];
    for (let i = 0; i < n; i++) ms.push((await get(p)).ms);
    console.log(p.split("?")[0].padEnd(11), ms.join(" "), "ms");
  }
}

// Needs with enough left, latest deadline first (live deadlines are fixed evening times).
async function pick(min: number) {
  const needs: any[] = (await get("/needs")).body.filter((n: any) => n.remaining >= min);
  needs.sort((a, b) => b.deadline.localeCompare(a.deadline) || b.remaining - a.remaining);
  if (!needs.length) throw new Error(`no need with ${min}+ remaining; reset the demo data`);
  return needs[0];
}
const claim = (n: any, name: string, qty: number, id = crypto.randomUUID()) =>
  api("POST", `/needs/${n.needId}/claims`, { volunteerId: id, volunteerName: name, qty });

// ---- recording helpers ----
type Ev = { w: number; x: number; y: number; bw?: number; bh?: number; label?: string };
type Rec = { tmp: string; name: string; ctx: BrowserContext; page: Page; t0: number; clicks: Ev[]; focus: Ev[]; notes: Record<string, unknown> };
let browser: Browser;
const open_: Rec[] = []; // recorders not yet saved; the runner saves them even when a beat throws
// Playwright screencasts at 1x CSS px even with deviceScaleFactor 2 (checked: a larger size only pads gray), so size = viewport.
const DESK = { viewport: { width: 1440, height: 900 }, size: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, size: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

async function open(name: string, kind: typeof DESK | typeof PHONE, init: (a: { key?: string; vol?: unknown }) => void, arg: { key?: string; vol?: unknown }): Promise<Rec> {
  const t0 = Date.now();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kr-"));
  const ctx = await browser.newContext({ ...kind, viewport: kind.viewport, deviceScaleFactor: 2, recordVideo: { dir: tmp, size: kind.size } }).catch((e) => { fs.rmSync(tmp, { recursive: true, force: true }); throw e; });
  await ctx.addInitScript(init, arg);
  if (MOCK) {
    await ctx.route(/execute-api/, (r) => r.abort()); // the browser can never reach the live API
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    await ctx.route(`${API}/**`, async (route) => {
      const req = route.request();
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      const u = new URL(req.url());
      const r = await mockApi(req.method(), u.pathname, u.searchParams, req.postDataJSON(), req.headers()["x-coordinator-key"]);
      return route.fulfill({ status: r.status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(r.body) });
    });
  }
  const rec = { tmp, name, ctx, page: await ctx.newPage(), t0, clicks: [], focus: [], notes: {} } as Rec;
  open_.push(rec);
  return rec;
}
const initDesk = ({ key, vol }: { key?: string; vol?: unknown }) => {
  if (key) sessionStorage.setItem("kr-coordinator-key", key); // pre-set session: the passcode is never typed or shown
  if (vol && !localStorage.getItem("kambal-volunteer")) localStorage.setItem("kambal-volunteer", JSON.stringify(vol));
};

const box = async (l: Locator) => { await l.first().scrollIntoViewIfNeeded(); const b = await l.first().boundingBox(); if (!b) throw new Error("no box"); return b; };
async function click(r: Rec, l: Locator, label?: string) {
  const b = await box(l);
  r.clicks.push({ w: Date.now(), x: b.x + b.width / 2, y: b.y + b.height / 2, label });
  await l.first().click();
}
// Marks a focus rect; several locators are merged into one union rect.
async function mark(r: Rec, label: string, ...ls: Locator[]) {
  await ls[ls.length - 1].first().scrollIntoViewIfNeeded(); // coordinates are for the page as it will be filmed
  const bs = [];
  for (const l of ls) bs.push(await l.first().boundingBox());
  const b = bs.filter((x) => x !== null) as { x: number; y: number; width: number; height: number }[];
  if (!b.length) throw new Error("no box for " + label);
  const x = Math.min(...b.map((q) => q.x)), y = Math.min(...b.map((q) => q.y));
  const x2 = Math.max(...b.map((q) => q.x + q.width)), y2 = Math.max(...b.map((q) => q.y + q.height));
  r.focus.push({ w: Date.now(), x: x + (x2 - x) / 2, y: y + (y2 - y) / 2, bw: x2 - x, bh: y2 - y, label });
}

function dur(f: string) {
  const o = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();
  if (o && o !== "N/A") return Number(o);
  throw new Error("ffprobe gave no duration for " + f);
}

// Closes the contexts, saves the webm and merges meta. t = seconds into the video: anchored to the moment recording stopped.
async function finish(failed: boolean, ...rs: Rec[]) {
  fs.mkdirSync(CLIPS, { recursive: true });
  const metaFile = path.join(CLIPS, "meta.json");
  for (const r of rs) {
    open_.splice(open_.indexOf(r), 1);
    try {
      const wc = Date.now();
      const vid = r.page.video()!;
      const vp = r.page.viewportSize()!;
      await r.ctx.close();
      const out = path.join(CLIPS, `${r.name}${failed ? ".FAILED" : ""}.webm`);
      await vid.saveAs(out);
      if (failed) { console.log(`failed beat: kept ${out}; meta.json and the good clip are untouched`); continue; }
      const D = dur(out);
      const t = (w: number) => Math.max(0, +((w - wc) / 1000 + D).toFixed(2));
      const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) : {};
      meta[r.name] = {
        durationSec: +D.toFixed(2), pixelWidth: Number(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width", "-of", "csv=p=0", out]).toString().trim()), viewport: vp,
        clicks: r.clicks.map((c) => ({ t: t(c.w), x: Math.round(c.x), y: Math.round(c.y) })),
        focus: r.focus.map((c) => ({ t: t(c.w), x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.bw!), h: Math.round(c.bh!), label: c.label })),
        notes: { ...r.notes, wallSec: +((wc - r.t0) / 1000).toFixed(2) },
      };
      fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2)); // per clip, so one failure keeps the others
      console.log(`saved ${out} (${D.toFixed(1)}s)`);
    } catch (e) {
      console.error(`could not save ${r.name}:`, e);
    } finally {
      fs.rmSync(r.tmp, { recursive: true, force: true });
    }
  }
}

// the volunteer's newest row for this need (rows are newest first), so earlier runs can't trip strict mode
const feedItem = (p: Page, who: string, n: any) =>
  p.getByTestId("feed-item").filter({ hasText: who }).filter({ hasText: new RegExp(n.itemLabel.replace(/s$/i, ""), "i") }).filter({ hasText: n.shelterName.replace(/\s*\(simulated\)/i, "") }).first();
const stats = (p: Page) => p.getByRole("region", { name: "Tonight's totals" });

// ---- beats ----
async function beat1() {
  await warmup(2);
  const r = await open("beat1-intake", DESK, initDesk, { key: passcode(), vol: undefined });
  const p = r.page;
  await p.goto(`${BASE}/coordinator/?view=intake`);
  await p.getByLabel("Caretaker's message").waitFor();
  await p.getByRole("option", { name: "Shelter A (simulated)" }).waitFor({ state: "attached" });
  await p.getByLabel("Shelter", { exact: true }).selectOption({ label: "Shelter A (simulated)" });
  await sleep(1500);
  await p.getByLabel("Caretaker's message").fill(PASTE);
  await sleep(1200);
  await click(r, p.getByRole("button", { name: "Read request" }), "Read request");
  const card = p.locator("article").filter({ hasText: "Item 1" });
  await card.first().waitFor({ timeout: 60_000 });
  await sleep(500);
  const cards = p.locator("article").filter({ hasText: /^Item \d/ });
  if ((await cards.count()) !== 1) throw new Error(`expected exactly 1 draft card, got ${await cards.count()}; check the model output`);
  await mark(r, "draft cards", cards.first());
  r.notes.draftQty = await p.locator("#d0-qty").inputValue();
  r.notes.draftDeadline = await p.locator("#d0-deadline").inputValue();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  r.notes.deadlineNextDay = !String(r.notes.draftDeadline).startsWith(today);
  if (r.notes.deadlineNextDay) console.warn("WARN: past 8 PM IST, the backend moved the deadline to tomorrow:", r.notes.draftDeadline);
  await sleep(2500);
  const approve = p.getByRole("button", { name: /^Approve/ });
  if (await approve.isDisabled()) throw new Error("Approve is disabled (the model left quantity or deadline empty); check the draft card");
  await mark(r, "approve button", approve);
  await click(r, approve, "Approve");
  const toast = p.getByText(/^Approved\./);
  await toast.waitFor();
  await p.getByRole("heading", { name: "Board" }).waitFor();
  await mark(r, "approved toast", toast);
  await sleep(3000);
  await finish(false, r);
}

async function beat2() {
  const n = await pick(2);
  if (n.remaining > 1) { // another volunteer takes all but one, and delivers so it can't lapse mid-take
    const c = await claim(n, "Karan", n.remaining - 1);
    if (c.status !== 201 || !c.body?.claim) throw new Error(`pre-claim for beat 2 failed: ${c.status} ${JSON.stringify(c.body)}`);
    await api("POST", `/needs/${n.needId}/claims/${c.body.claim.claimId}/delivered`, { volunteerId: c.body.claim.volunteerId });
  }
  await warmup(2);
  const mkPhone = (name: string, who: string) => open(name, PHONE, initDesk, { vol: { id: crypto.randomUUID(), name: who } });
  const a = await mkPhone("beat2-phone-a", "Aman"), b = await mkPhone("beat2-phone-b", "Riya");
  const card = (p: Page) => p.locator("article").filter({ has: p.locator(`#q-${n.needId}`) });
  for (const r of [a, b]) {
    await r.page.goto(`${BASE}/v/?view=needs`);
    await card(r.page).waitFor();
    await card(r.page).evaluate((e) => e.scrollIntoView({ block: "center" }));
  }
  await sleep(2500);
  const btn = (r: Rec) => card(r.page).getByRole("button", { name: /^Claim / });
  await Promise.all([a, b].map((r) => click(r, btn(r), "Claim")));
  const msg = (r: Rec) => r.page.getByText(/You're bringing|left now|All taken now/).first();
  await Promise.all([a, b].map((r) => msg(r).waitFor({ timeout: 20_000 })));
  for (const r of [a, b]) {
    const text = (await msg(r).innerText()).trim();
    r.notes.message = text;
    r.notes.won = text.startsWith("You're bringing");
    await mark(r, r.notes.won ? "winner toast" : "loser message", msg(r));
  }
  console.log("race:", `Aman ${a.notes.won ? "WON" : "lost"}, Riya ${b.notes.won ? "WON" : "lost"}; loser saw "${(a.notes.won ? b : a).notes.message}"`);
  await sleep(3200);
  await finish(false, a, b);
}

async function beat3() {
  const n = await pick(5);
  await warmup(2);
  const r = await open("beat3-lapse", DESK, initDesk, {});
  const p = r.page;
  await p.goto(`${BASE}/tonight/`);
  await stats(p).getByText("Still Uncovered").waitFor();
  await p.getByRole("heading", { name: "Live Activity & Impact Feed" }).waitFor();
  await sleep(2500);
  const c = await claim(n, "Meera", Math.min(10, n.remaining));
  if (c.status !== 201 || !c.body?.claim) throw new Error("claim failed " + c.status);
  const item = feedItem(p, "Meera", n);
  await item.getByText("En route", { exact: true }).waitFor({ timeout: 20_000 });
  await mark(r, "before lapse: stats and claim", stats(p), item);
  await sleep(3000);
  await item.getByText("Lapsed • Reopened automatically", { exact: true }).waitFor({ timeout: LAPSE_WAIT });
  await sleep(600);
  await mark(r, "after lapse: reopened row and stats", stats(p), item);
  await sleep(4500);
  await finish(false, r);
}

async function beat4() {
  const n = await pick(6);
  await warmup(2);
  const r = await open("beat4-tonight", DESK, initDesk, {});
  const p = r.page;
  await p.goto(`${BASE}/tonight/`);
  await stats(p).getByText("On The Way").waitFor();
  await p.getByRole("heading", { name: "Live Activity & Impact Feed" }).waitFor();
  await sleep(3000);
  const c = await claim(n, "Dev", 5);
  if (c.status !== 201 || !c.body?.claim) throw new Error("claim failed " + c.status);
  const item = feedItem(p, "Dev", n);
  await item.getByText("En route", { exact: true }).waitFor({ timeout: 20_000 });
  await mark(r, "claim appears: stats and feed", stats(p), item);
  await sleep(2500);
  await api("POST", `/needs/${n.needId}/claims/${c.body.claim.claimId}/delivered`, { volunteerId: c.body.claim.volunteerId });
  await item.getByText("✓ Delivered", { exact: true }).waitFor({ timeout: 20_000 });
  await sleep(500);
  await mark(r, "delivery appears: stats and feed", stats(p), item);
  await sleep(3500);
  await finish(false, r);

  await warmup(2);
  const u = await open("beat4-uncovered", DESK, initDesk, { vol: { id: crypto.randomUUID(), name: "Aman" } });
  await u.page.goto(`${BASE}/uncovered/`);
  await u.page.getByRole("heading", { name: "Urgent Uncovered Items" }).waitFor();
  await u.page.locator("article").first().waitFor();
  await sleep(1500);
  await mark(u, "uncovered banner", u.page.getByText(/uncovered across/));
  await mark(u, "first card", u.page.locator("article").first());
  await sleep(6000);
  await finish(false, u);
}

const cmd = process.argv[2];
const steps: Record<string, () => Promise<void>> = { beat1, beat2, beat3, beat4 };
if (cmd === "warmup") await warmup();
else if (cmd === "all" || steps[cmd]) {
  browser = await chromium.launch();
  try {
    for (const s of cmd === "all" ? ["beat1", "beat2", "beat3", "beat4"] : [cmd]) {
      console.log("==", s);
      try { await steps[s](); } catch (e) { await finish(true, ...open_); throw e; } // saves whatever was recorded, even after an error
    }
  } finally { await browser.close(); }
} else console.log("usage: npx tsx capture.ts warmup | all | beat1 | beat2 | beat3 | beat4");
