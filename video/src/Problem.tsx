import React from "react";
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from "remotion";
import {C, Caption, fontFamily} from "./components";

const ROW = 92;
const VIEW = 600;
// [at frame, who, shelter, text, highlighted]
const MSGS: [number, string, string, string, boolean][] = [
  [30, "Maria", "Northside Shelter", "Cold tonight. We need 20 blankets by 8 pm.", false],
  [75, "Daniel", "Riverside Shelter", "Riverside needs 15 blankets too. Anyone?", false],
  [120, "Sam", "", "I'll bring 20", true],
  [160, "Priya", "", "I'll bring 20", true],
  [200, "Jo", "", "I'll bring 20", true],
  [250, "Maria", "Northside Shelter", "Thank you all!", false],
  [290, "Sam", "", "On my way", false],
  [330, "Priya", "", "Leaving now too", false],
  [370, "Jo", "", "Car is warming up", false],
  [410, "Sam", "", "See you at 8", false],
];

export const Problem = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = MSGS.map(([at]) => spring({frame: f - at, fps, config: {damping: 200}, durationInFrames: 18}));
  const offset = Math.max(0, p.reduce((s, v) => s + v * ROW, 0) - VIEW + 12);
  return (
    <AbsoluteFill style={{fontFamily}}>
      <div style={{position: "absolute", left: 580, top: 120, width: 760, borderRadius: 24, background: C.panel, boxShadow: "0 40px 120px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.06)", overflow: "hidden"}}>
        <div style={{height: 80, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 32px", borderBottom: `1px solid ${C.line}`}}>
          <span style={{fontSize: 28, fontWeight: 600, color: C.text}}>Winter Helpers</span>
          <span style={{fontSize: 20, fontWeight: 600, color: C.amber, border: `1px solid ${C.amber}`, borderRadius: 999, padding: "6px 16px"}}>Simulated chat</span>
        </div>
        <div style={{position: "relative", height: VIEW, overflow: "hidden", WebkitMaskImage: `linear-gradient(rgba(0,0,0,${1 - Math.min(1, offset / 40)}), #000 14%)`}}>
          {MSGS.map(([, who, shelter, text, hot], i) => (
            <div key={i} style={{position: "absolute", left: 32, right: 32, top: i * ROW - offset, height: ROW, display: "flex", gap: 16, opacity: p[i], transform: `translateY(${(1 - p[i]) * 14}px)`}}>
              <div style={{width: 48, height: 48, borderRadius: 24, background: C.line, color: C.text, fontSize: 20, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 6}}>{who[0]}</div>
              <div>
                <div style={{fontSize: 20, color: C.muted, marginBottom: 6}}>{who}{shelter && ` · ${shelter}`}</div>
                <div style={{display: "inline-block", fontSize: 28, color: C.text, padding: "10px 20px", borderRadius: 18, background: hot ? "rgba(245,165,36,.16)" : "#1b2b4b", border: `1px solid ${hot ? C.amber : "transparent"}`}}>{text}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Caption at={290} dur={230}>Some shelters get three times the blankets. Some get none.</Caption>
    </AbsoluteFill>
  );
};
