import React from "react";
import {AbsoluteFill, interpolate, useCurrentFrame} from "remotion";
import {C, Caption, fontFamily} from "./components";

const NW = 230;
const NH = 96;
// [name, note, center x, center y]; array order is the order a request flows
const NODES: [string, string, number, number][] = [
  ["Amplify", "Web app", 260, 540],
  ["API Gateway", "Front door", 540, 540],
  ["Lambda", "Business logic", 820, 540],
  ["Amazon Bedrock", "Reads the message", 1100, 380],
  ["DynamoDB", "Claims", 1100, 700],
  ["Step Functions", "Claim window", 1380, 700],
  ["Amazon SNS", "Alerts", 1660, 700],
];
const EDGES = [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6]];
// frame each node starts lighting: its name is spoken 0.2 s after it turns amber (placed voice-over, final mix); Bedrock and DynamoDB are alternatives at the same step
const LIT = [117, 213, 255, 311, 311, 420, 487];
const litAt = (i: number) => LIT[i];
const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;

export const Arch = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{fontFamily}}>
      <svg width={1920} height={1080} style={{position: "absolute"}}>
        {EDGES.map(([a, b], i) => {
          const [, , ax, ay] = NODES[a];
          const [, , bx, by] = NODES[b];
          const p = interpolate(f, [litAt(b) - 30, litAt(b)], [0, 1], clamp);
          const d = {x1: ax + NW / 2, y1: ay, x2: bx - NW / 2, y2: by};
          return (
            <g key={i}>
              <line {...d} stroke={C.line} strokeWidth={3} />
              <line {...d} stroke={C.amber} strokeWidth={3} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
            </g>
          );
        })}
      </svg>
      {NODES.map(([name, note, x, y], i) => {
        const l = interpolate(f, [litAt(i), litAt(i) + 18], [0, 1], clamp);
        return (
          <div key={name} style={{position: "absolute", left: x - NW / 2, top: y - NH / 2, width: NW, height: NH, boxSizing: "border-box", borderRadius: 20, background: C.panel, border: `2px solid ${l > 0.5 ? C.amber : C.line}`, boxShadow: `0 0 ${50 * l}px rgba(245,165,36,${0.3 * l})`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4}}>
            <div style={{fontSize: 24, fontWeight: 600, whiteSpace: "nowrap", color: l > 0.5 ? C.amber : C.text}}>{name}</div>
            <div style={{fontSize: 20, color: C.muted}}>{note}</div>
          </div>
        );
      })}
      <Caption at={20} dur={560}>One request, seven AWS services.</Caption>
    </AbsoluteFill>
  );
};
