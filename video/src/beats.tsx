import React, {useEffect, useState} from "react";
import {AbsoluteFill, continueRender, delayRender, Freeze, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {C, Caption, ClickRing, ConsoleSlot, Fade, fontFamily, Phone, ServiceLabel, Window, ZoomTo, type Zoom} from "./components";

export type Focus = {t: number; x: number; y: number; w: number; h: number; label: string};
export type ClipMeta = {durationSec: number; pixelWidth?: number; viewport: {width: number; height: number}; clicks: {t: number; x: number; y: number}[]; focus: Focus[]};
export type Meta = Record<string, ClipMeta>;
type Box = {x: number; y: number; k: number}; // css px -> stage px: box.x + css * box.k
type Item = {m: ClipMeta; box: Box; id?: number};

const FPS = 30;
const ZOOM_FRAMES = 20 + 54 + 22; // in + hold + out, matches ZoomTo defaults

/** Loads clips/meta.json at render time; a missing file means "no clips yet" (placeholders render). */
export const useMeta = (): Meta | null => {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [handle] = useState(() => delayRender("meta.json"));
  useEffect(() => {
    // Keep only well-formed entries whose .webm exists; the rest fall back to placeholders.
    const load = async () => {
      const raw: Record<string, Partial<ClipMeta>> = (await fetch(staticFile("meta.json")).then((r) => (r.ok ? r.json() : {}))) ?? {};
      const out: Meta = {};
      await Promise.all(
        Object.entries(raw).map(async ([name, m]) => {
          const ok = typeof m?.durationSec === "number" && m.viewport?.width && m.viewport?.height && (await fetch(staticFile(`${name}.webm`), {method: "HEAD"}).then((r) => r.ok));
          if (ok) out[name] = {...(m as ClipMeta), clicks: m.clicks ?? [], focus: m.focus ?? []};
        }),
      );
      return out;
    };
    load()
      .catch(() => ({}))
      .then((j) => {
        setMeta(j ?? {});
        continueRender(handle);
      });
  }, [handle]);
  return meta;
};

// If a clip is longer than its beat, play the stretch that starts 2 s before the first focus.
const startOf = (ms: ClipMeta[], beatSec: number) => {
  if (!ms.length) return 0;
  const dur = Math.min(...ms.map((m) => m.durationSec));
  if (dur <= beatSec) return Math.max(0, Math.min(...ms.map((m) => m.clicks[0]?.t ?? 3)) - 3); // skip the empty form before the first click
  const t = Math.min(...ms.map((m) => m.focus[0]?.t ?? 2));
  return Math.min(Math.max(0, t - 2), dur - beatSec);
};

// Focus -> sequential zooms (never overlapping); clicks -> rings. Both mapped from CSS px to stage px.
const plan = (items: Item[], start: number, frames: number) => {
  const zooms: Zoom[] = [];
  let free = 0;
  const foci = items.flatMap(({m, box, id}) => m.focus.map((f) => ({f, box, id}))).sort((a, b) => a.f.t - b.f.t);
  for (const {f, box, id} of foci) {
    const at = Math.max(Math.round((f.t - start) * FPS) - 8, free, 0);
    // skip a zoom that would start more than 0.7 s after its moment, or not fit in the beat
    if (f.t < start || at + ZOOM_FRAMES > frames || at - (Math.round((f.t - start) * FPS) - 8) > 20) continue;
    // meta focus x,y are the rect CENTER (css px)
    zooms.push({at, rect: {x: box.x + (f.x - f.w / 2) * box.k, y: box.y + (f.y - f.h / 2) * box.k, w: f.w * box.k, h: f.h * box.k}, id});
    free = at + ZOOM_FRAMES + 8;
  }
  const clicks = items.flatMap(({m, box, id}) => m.clicks.map((c) => ({x: box.x + c.x * box.k, y: box.y + c.y * box.k, at: Math.round((c.t - start) * FPS), id}))).filter((c) => c.at >= 0 && c.at < frames);
  return {zooms, clicks};
};

// Keep the on-screen upscale of the footage <= 1.25 (1x clips zoom less, 2x clips hit the 2.4 cap). pixelWidth defaults to the CSS viewport width (1x).
const maxZoomOf = (m: ClipMeta | undefined, onScreenW: number) => (m ? Math.min(2.4, Math.max(1, (1.25 * (m.pixelWidth ?? m.viewport.width)) / onScreenW)) : 2.4);

const Clip: React.FC<{name: string; m?: ClipMeta; start: number}> = ({name, m, start}) => {
  const f = useCurrentFrame();
  if (!m)
    return (
      <AbsoluteFill style={{background: C.panel, alignItems: "center", justifyContent: "center", fontFamily, color: C.muted, fontSize: 40, textAlign: "center", padding: 24}}>
        {name} (placeholder)
      </AbsoluteFill>
    );
  const last = Math.max(0, Math.floor((m.durationSec - start) * FPS) - 2); // hold the last frame if the beat outlasts the clip
  return (
    <Freeze frame={Math.min(f, last)}>
      <OffthreadVideo src={staticFile(`${name}.webm`)} trimBefore={Math.round(start * FPS)} muted style={{width: "100%", height: "100%", objectFit: "cover"}} />
    </Freeze>
  );
};

const DesktopClip: React.FC<{name: string; m?: ClipMeta; frames: number; caption: string; caption2?: string; from?: number}> = ({name, m, frames, caption, caption2, from}) => {
  const vp = m?.viewport ?? {width: 1440, height: 900};
  const k = 1200 / vp.width;
  const box = {x: 360, y: 150, k};
  const start = from ?? (m ? startOf([m], frames / FPS) : 0);
  const {zooms, clicks} = m ? plan([{m, box}], start, frames) : {zooms: [], clicks: []};
  // second caption switches in at the focus labelled "deadline corrected"; without it, one caption
  const sw = caption2 && m?.focus.find((f) => f.label === "deadline corrected");
  const swAt = sw ? Math.round((sw.t - start) * FPS) : 0;
  const two = sw && swAt > 30 && swAt < frames - 45;
  return (
    <AbsoluteFill>
      <ZoomTo zooms={zooms} maxZoom={maxZoomOf(m, 1200)}>
        <Window x={360} y={110} width={1200} height={vp.height * k}>
          <Clip name={name} m={m} start={start} />
        </Window>
        {clicks.map((c, i) => <ClickRing key={i} {...c} />)}
      </ZoomTo>
      <Caption at={6} dur={two ? swAt - 6 : frames - 6}>{caption}</Caption>
      {two && <Caption at={swAt} dur={frames - swAt}>{caption2}</Caption>}
    </AbsoluteFill>
  );
};

type Part = {name: string; frames: number; caption: string; caption2?: string; from?: number}; // from: clip second to start at

/** Desktop clips in sequence (cross-faded), then an optional 8 s console slot. */
export const ClipBeat: React.FC<{meta: Meta; label: string; parts: Part[]; slot?: {n: 1 | 2; what: string}}> = ({meta, label, parts, slot}) => {
  let at = 0;
  return (
    <AbsoluteFill>
      {parts.map((p) => {
        const from = at;
        at += p.frames;
        return (
          <Sequence key={p.name + (p.from ?? "")} from={from} durationInFrames={p.frames}>
            <Fade edge={9}><DesktopClip name={p.name} m={meta[p.name]} frames={p.frames} caption={p.caption} caption2={p.caption2} from={p.from} /></Fade>
          </Sequence>
        );
      })}
      {slot && (
        <Sequence from={at} durationInFrames={240}>
          <Fade edge={9}><ConsoleSlot {...slot} /></Fade>
        </Sequence>
      )}
      <ServiceLabel>{label}</ServiceLabel>
    </AbsoluteFill>
  );
};

/** Two phones side by side. Zooms happen inside each phone's own screen (so both stay fully visible), one at a time across both. */
export const PhonesBeat: React.FC<{meta: Meta}> = ({meta}) => {
  const {durationInFrames: frames} = useVideoConfig();
  const names = ["beat2-phone-a", "beat2-phone-b"];
  const xs = [521, 1020];
  const ms = names.map((n) => meta[n]);
  // start 6 s before the claim click; "before race" marks stay un-zoomed
  const start = Math.max(0, Math.min(...ms.map((m) => m?.clicks[0]?.t ?? 9)) - 6);
  const k = 351 / 390;
  const h = Math.round(844 * k);
  const box = (m?: ClipMeta) => ({x: 0, y: 0, k: 351 / (m?.viewport.width ?? 390)}); // screen-local coordinates
  const {zooms, clicks} = plan(ms.flatMap((m, i) => (m ? [{m: {...m, focus: m.focus.filter((f) => f.label !== "before race")}, box: box(m), id: i}] : [])), start, frames);
  return (
    <AbsoluteFill>
      {names.map((n, i) => (
        <Phone key={n} x={xs[i]} y={120} width={351} height={h}>
          <ZoomTo zooms={zooms.filter((z) => z.id === i)} maxZoom={maxZoomOf(ms[i], 351)} size={{w: 351, h}}>
            <Clip name={n} m={ms[i]} start={start} />
            {clicks.filter((c) => c.id === i).map((c, j) => <ClickRing key={j} {...c} />)}
          </ZoomTo>
        </Phone>
      ))}
      <Caption at={6} dur={frames - 6}>No double claims.</Caption>
      <ServiceLabel>Amazon DynamoDB, conditional write</ServiceLabel>
    </AbsoluteFill>
  );
};
