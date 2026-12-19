import {Composition} from "remotion";
import {KambalRun} from "./KambalRun";

const base = {component: KambalRun, fps: 30, width: 1920, height: 1080} as const;

export const Root = () => (
  <>
    <Composition id="KambalRun" durationInFrames={4950} {...base} />
    <Composition id="Preview" durationInFrames={1200} {...base} />
  </>
);
