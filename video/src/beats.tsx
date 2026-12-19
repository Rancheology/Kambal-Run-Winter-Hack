import React, {useEffect, useState} from "react";
import {AbsoluteFill, continueRender, delayRender, Freeze, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {C, Caption, ClickRing, ConsoleSlot, Fade, fontFamily, Phone, ServiceLabel, Window, ZoomTo, type Zoom} from "./components";

export type Focus = {t: number; x: number; y: number; w: number; h: number; label: string};
export type ClipMeta = {durationSec: number; pixelWidth?: number; viewport: {width: number; height: number}; clicks: {t: number; x: number; y: number}[]; focus: Focus[]};
export type Meta = Record<string, ClipMeta>;
type Box = {x: number; y: number; k: number}; // css px -> stage px: box.x + css * box.k
type Item = {m: ClipMeta; box: Box};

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
  if (dur <= beatSec) return 0;
  const t = Math.min(...ms.map((m) => m.focus[0]?.t ?? 2));
  return Math.min(Math.max(0, t - 2), dur - beatSec);
};

// Focus -> sequential zooms (never overlapping); clicks -> rings. Both mapped from CSS px to stage px.
const plan = (items: Item[], start: number, frames: number) => {
  const zooms: Zoom[] = [];
  let free = 0;
  const foci = items.flatMap(({m, box}) => m.focus.map((f) => ({f, box}))).sort((a, b) => a.f.t - b.f.t);
  for (const {f, box} of foci) {
    const at = Math.max(Math.round((f.t - start) * FPS) - 8, free, 0);
    if (f.t < start || at + ZOOM_FRAMES > frames) continue;
    zooms.push({at, rect: {x: box.x + f.x * box.k, y: box.y + f.y * box.k, w: f.w * box.k, h: f.h * box.k}});
    free = at + ZOOM_FRAMES + 8;
  }
  const clicks = items.flatMap(({m, box}) => m.clicks.map((c) => ({x: box.x + c.x * box.k, y: box.y + c.y * box.k, at: Math.round((c.t - start) * FPS)}))).filter((c) => c.at >= 0 && c.at < frames);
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

const DesktopClip: React.FC<{name: string; m?: ClipMeta; frames: number; caption: string}> = ({name, m, frames, caption}) => {
  const vp = m?.viewport ?? {width: 1440, height: 900};
  const k = 1200 / vp.width;
  const box = {x: 360, y: 150, k};
  const start = m ? startOf([m], frames / FPS) : 0;
  const {zooms, clicks} = m ? plan([{m, box}], start, frames) : {zooms: [], clicks: []};
  return (
    <AbsoluteFill>
      <ZoomTo zooms={zooms} maxZoom={maxZoomOf(m, 1200)}>
        <Window x={360} y={110} width={1200} height={vp.height * k}>
          <Clip name={name} m={m} start={start} />
        </Window>
        {clicks.map((c, i) => <ClickRing key={i} {...c} />)}
      </ZoomTo>
      <Caption at={6} dur={frames - 6}>{caption}</Caption>
    </AbsoluteFill>
  );
};

type Part = {name: string; frames: number; caption: string};

/** Desktop clips in sequence (cross-faded), then an optional 8 s console slot. */
export const ClipBeat: React.FC<{meta: Meta; label: string; parts: Part[]; slot?: {n: 1 | 2; what: string}}> = ({meta, label, parts, slot}) => {
  let at = 0;
  return (
    <AbsoluteFill>
      {parts.map((p) => {
        const from = at;
        at += p.frames;
        return (
          <Sequence key={p.name} from={from} durationInFrames={p.frames}>
            <Fade edge={9}><DesktopClip name={p.name} m={meta[p.name]} frames={p.frames} caption={p.caption} /></Fade>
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

/** Two phones side by side; zooms visit the focus boxes of both, one at a time. */
export const PhonesBeat: React.FC<{meta: Meta}> = ({meta}) => {
  const {durationInFrames: frames} = useVideoConfig();
  const names = ["beat2-phone-a", "beat2-phone-b"];
  const xs = [521, 1020];
  const ms = names.map((n) => meta[n]);
  const start = startOf(ms.filter(Boolean), frames / FPS);
  const boxes = ms.map((m, i) => ({x: xs[i] + 14, y: 124, k: 351 / (m?.viewport.width ?? 390)}));
  const {zooms, clicks} = plan(ms.flatMap((m, i) => (m ? [{m, box: boxes[i]}] : [])), start, frames);
  return (
    <AbsoluteFill>
      <ZoomTo zooms={zooms} maxZoom={Math.min(...ms.map((m) => maxZoomOf(m, 351)))}>
        {names.map((n, i) => (
          <Phone key={n} x={xs[i]} y={110} width={351} height={Math.round((ms[i]?.viewport.height ?? 844) * boxes[i].k)}>
            <Clip name={n} m={ms[i]} start={start} />
          </Phone>
        ))}
        {clicks.map((c, i) => <ClickRing key={i} {...c} />)}
      </ZoomTo>
      <Caption at={6} dur={frames - 6}>No double claims.</Caption>
      <ServiceLabel>Amazon DynamoDB, conditional write</ServiceLabel>
    </AbsoluteFill>
  );
};
