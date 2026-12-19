import React from "react";
import {AbsoluteFill, Sequence} from "remotion";
import {Arch} from "./Arch";
import {ClipBeat, PhonesBeat, useMeta} from "./beats";
import {Intro, Title, End} from "./Cards";
import {C, Fade} from "./components";
import {Problem} from "./Problem";

export const KambalRun = () => {
  const meta = useMeta();
  if (!meta) return null;
  const scene = (from: number, dur: number, el: React.ReactNode) => (
    <Sequence from={from} durationInFrames={dur}>
      <Fade>{el}</Fade>
    </Sequence>
  );
  return (
    <AbsoluteFill style={{background: C.bg}}>
      {scene(0, 300, <Intro />)}
      {scene(300, 540, <Problem />)}
      {scene(840, 180, <Title />)}
      {scene(1020, 930, <ClipBeat meta={meta} label="Amazon Bedrock (Nova)" parts={[{name: "beat1-intake", frames: 930, from: 0.75, caption: "A caretaker's message, read by Amazon Nova.", caption2: "Check it, correct it, approve it."}]} />)}
      {scene(1950, 900, <PhonesBeat meta={meta} />)}
      {scene(2850, 600, <ClipBeat meta={meta} label="AWS Step Functions" parts={[{name: "beat3-lapse", frames: 180, from: 5.1, caption: "A claim holds the blankets, for now."}, {name: "beat3-lapse", frames: 180, from: 125, caption: "2 minutes later, the blankets reopen by themselves."}]} slot={{n: 1, what: "Step Functions execution: the claim window timer"}} />)}
      {scene(3450, 600, <ClipBeat meta={meta} label="Amazon DynamoDB" parts={[{name: "beat4-tonight", frames: 180, caption: "Tonight, updating live."}, {name: "beat4-uncovered", frames: 180, caption: "And what is still uncovered."}]} slot={{n: 2, what: "DynamoDB console: the claims table"}} />)}
      {scene(4050, 600, <Arch />)}
      {scene(4650, 300, <End />)}
    </AbsoluteFill>
  );
};
