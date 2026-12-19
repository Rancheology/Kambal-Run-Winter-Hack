import React from "react";
import {AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {loadFont} from "@remotion/google-fonts/Inter";

export const {fontFamily} = loadFont("normal", {weights: ["400", "600", "700"], subsets: ["latin"]});
export const C = {bg: "#0b1426", panel: "#13203a", line: "#26365a", text: "#f3f6fc", muted: "#8fa0bf", amber: "#f5a524"};
export const W = 1920;
export const H = 1080;
export type Rect = {x: number; y: number; w: number; h: number};

const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;

/** Fades a scene in and out over its own Sequence (cross-fade through the background). */
export const Fade: React.FC<{edge?: number; children: React.ReactNode}> = ({edge = 12, children}) => {
  const f = useCurrentFrame();
  const {durationInFrames: d} = useVideoConfig();
  return <AbsoluteFill style={{opacity: interpolate(f, [0, edge, d - edge, d], [0, 1, 1, 0], clamp)}}>{children}</AbsoluteFill>;
};

/** Burned-in bottom line. `at` and `dur` are frames within the parent Sequence. */
export const Caption: React.FC<{at?: number; dur: number; children: React.ReactNode}> = ({at = 0, dur, children}) => {
  const f = useCurrentFrame() - at;
  const o = interpolate(f, [0, 15, dur - 15, dur], [0, 1, 1, 0], clamp);
  return (
    <div style={{position: "absolute", left: 0, right: 0, bottom: 84, textAlign: "center", fontFamily, fontWeight: 600, fontSize: 42, color: C.text, opacity: o, transform: `translateY(${(1 - o) * 14}px)`, textShadow: "0 2px 18px rgba(11,20,38,.9)"}}>
      <span style={{display: "inline-block", background: "rgba(11,20,38,.82)", borderRadius: 18, padding: "8px 30px"}}>{children}</span>
    </div>
  );
};

/** Small top-right label naming the AWS service at work. */
export const ServiceLabel: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div style={{position: "absolute", top: 52, right: 64, display: "flex", alignItems: "center", gap: 12, fontFamily, fontWeight: 600, fontSize: 24, color: C.muted, background: "rgba(11,20,38,.92)", border: `1px solid ${C.line}`, borderRadius: 999, padding: "10px 22px"}}>
    <span style={{width: 10, height: 10, borderRadius: 5, background: C.amber}} />
    {children}
  </div>
);

/** Desktop frame: content area is width x height (stage px) below a 40 px title bar. */
export const Window: React.FC<{x: number; y: number; width: number; height: number; children: React.ReactNode}> = ({x, y, width, height, children}) => (
  <div style={{position: "absolute", left: x, top: y, width, height: height + 40, borderRadius: 16, overflow: "hidden", background: C.panel, boxShadow: "0 40px 120px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.06)"}}>
    <div style={{height: 40, display: "flex", alignItems: "center", gap: 8, paddingLeft: 16}}>
      {[0, 1, 2].map((i) => <span key={i} style={{width: 12, height: 12, borderRadius: 6, background: C.line}} />)}
    </div>
    <div style={{position: "relative", width, height, overflow: "hidden", background: "#000"}}>{children}</div>
  </div>
);

/** Plain generic phone: screen is width x height (stage px) inside a 14 px bezel. */
export const Phone: React.FC<{x: number; y: number; width: number; height: number; children: React.ReactNode}> = ({x, y, width, height, children}) => (
  <div style={{position: "absolute", left: x, top: y, width: width + 28, height: height + 28, borderRadius: 46, background: "#070c18", boxShadow: "0 40px 120px rgba(0,0,0,.55), 0 0 0 2px #26365a"}}>
    <div style={{position: "absolute", left: 14, top: 14, width, height, borderRadius: 33, overflow: "hidden", background: "#000"}}>{children}</div>
  </div>
);

export type Zoom = {at: number; rect: Rect; hold?: number; id?: number}; // id: which item the zoom belongs to
const IN = 20; // 0.67 s
const OUT = 22;

/** Zooms the stage into rect (stage px), holds, eases back. Schedule zooms so they never overlap. */
/** size: the area being zoomed (default: the whole stage); rects are in that area's coordinates. */
export const ZoomTo: React.FC<{zooms: Zoom[]; maxZoom?: number; size?: {w: number; h: number}; children: React.ReactNode}> = ({zooms, maxZoom = 2.4, size: area, children}) => {
  const size = area ?? {w: W, h: H};
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  let p = 0;
  let z = zooms[0];
  for (const zm of zooms) {
    const pin = spring({frame: f - zm.at, fps, config: {damping: 200}, durationInFrames: IN});
    const pout = spring({frame: f - (zm.at + IN + (zm.hold ?? 54)), fps, config: {damping: 200}, durationInFrames: OUT});
    if (pin * (1 - pout) > p) {
      p = pin * (1 - pout);
      z = zm;
    }
  }
  let t = "none";
  if (z) {
    const S = Math.min(maxZoom, Math.max(area ? 1.15 : 1, Math.min(size.w / (z.rect.w * 1.3), size.h / (z.rect.h * 1.3))));
    const s = 1 + (S - 1) * p;
    // inside a bounded area (a phone screen) never pan past the content edge
    const pan = (c: number, len: number) => (area ? Math.min(0, Math.max(len * (1 - S), len / 2 - S * c)) : len / 2 - S * c) * p;
    t = `translate(${pan(z.rect.x + z.rect.w / 2, size.w)}px, ${pan(z.rect.y + z.rect.h / 2, size.h)}px) scale(${s})`;
  }
  return <AbsoluteFill style={{transformOrigin: "0 0", transform: t}}>{children}</AbsoluteFill>;
};

/** Amber ring that expands and fades at (x, y) stage px, starting at frame `at`. */
export const ClickRing: React.FC<{x: number; y: number; at: number}> = ({x, y, at}) => {
  const t = useCurrentFrame() - at;
  if (t < 0 || t > 24) return null;
  return <div style={{position: "absolute", left: x - 36, top: y - 36, width: 72, height: 72, borderRadius: 36, border: `4px solid ${C.amber}`, opacity: interpolate(t, [0, 24], [0.9, 0]), transform: `scale(${interpolate(t, [0, 24], [0.4, 1.7])})`}} />;
};

const SHOT = {x: 210, y: 110, w: 1500, h: 717}; // console screenshot window, stage px (image is 1903 x 911)
const sx = (ix: number) => SHOT.x + (ix * SHOT.w) / 1903;
const sy = (iy: number) => SHOT.y + 40 + (iy * SHOT.w) / 1903;
// per shot: file, fade window (frames in the 240 f slot), caption, zoom target in image px
const SHOTS = {
  1: [
    {file: "sfn-1.png", from: 0, to: 140, zoom: {at: 20, x: 400, y: 530, w: 1400, h: 165}},
    {file: "sfn-2.png", from: 120, to: 240, zoom: {at: 140, x: 1108, y: 530, w: 695, h: 260}},
  ],
  2: [{file: "ddb.png", from: 0, to: 240, zoom: {at: 30, x: 625, y: 595, w: 1255, h: 265}}],
} as const;
const CAPTION = {1: "Every claim runs its own Step Functions workflow.", 2: "Needs, shelters and claims in one DynamoDB table."};

/** 8 s slot showing the user's AWS console screenshots, one eased zoom per image. */
export const ConsoleSlot: React.FC<{n: 1 | 2}> = ({n}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{fontFamily}}>
      {SHOTS[n].map((s) => {
        const {at, x, y, w, h} = s.zoom;
        const o = interpolate(f, [s.from, s.from + 20, s.to - 20, s.to], [s.from ? 0 : 1, 1, 1, s.to === 240 ? 1 : 0], clamp);
        return (
          <AbsoluteFill key={s.file} style={{opacity: o}}>
            <ZoomTo maxZoom={1.4} zooms={[{at, rect: {x: sx(x), y: sy(y), w: (w * SHOT.w) / 1903, h: (h * SHOT.w) / 1903}}]}>
              <Window x={SHOT.x} y={SHOT.y} width={SHOT.w} height={SHOT.h}>
                <Img src={staticFile(`console/${s.file}`)} style={{width: "100%", height: "100%"}} />
              </Window>
            </ZoomTo>
          </AbsoluteFill>
        );
      })}
      <Caption dur={240}>{CAPTION[n]}</Caption>
    </AbsoluteFill>
  );
};
