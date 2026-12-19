import React from "react";
import {AbsoluteFill, interpolate, useCurrentFrame} from "remotion";
import {C, fontFamily} from "./components";
import {LIVE_URL, REPO_URL} from "./config";

const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
const Line: React.FC<{at: number; out?: number; size: number; weight?: number; color?: string; children: React.ReactNode; style?: React.CSSProperties}> = ({at, out = 1e9, size, weight = 600, color = C.text, children, style}) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at, at + 36, out, out + 24], [0, 1, 1, 0], clamp);
  return <div style={{fontFamily, fontSize: size, fontWeight: weight, color, opacity: o, transform: `translateY(${(1 - o) * 16}px)`, textAlign: "center", maxWidth: 1500, ...style}}>{children}</div>;
};

const Center: React.FC<{children: React.ReactNode; gap?: number}> = ({children, gap = 0}) => (
  <AbsoluteFill style={{alignItems: "center", justifyContent: "center", gap}}>{children}</AbsoluteFill>
);

/** 0:00-0:10, slow reveal on black. */
export const Intro = () => (
  <AbsoluteFill style={{background: "#000"}}>
    <Center>
      <Line at={30} out={150} size={88}>A winter night.</Line>
    </Center>
    <Center>
      <Line at={200} size={72} style={{maxWidth: 1760}}>Shelters ask for blankets in group chats.</Line>
    </Center>
  </AbsoluteFill>
);

export const Title = () => (
  <Center gap={28}>
    <Line at={6} size={96} weight={700}>Kambal Run</Line>
    <Line at={50} size={64} weight={400} color={C.amber}>Every blanket has exactly one person bringing it.</Line>
  </Center>
);

export const End = () => (
  <Center gap={30}>
    <Line at={6} size={96} weight={700}>Built on AWS</Line>
    <Line at={40} size={44} weight={400} color={C.amber}>{LIVE_URL.replace("https://", "")}</Line>
    <Line at={60} size={44} weight={400} color={C.muted}>{REPO_URL}</Line>
    <Line at={90} size={28} weight={400} color={C.muted} style={{marginTop: 50}}>Shelters in this demo are simulated.</Line>
  </Center>
);
