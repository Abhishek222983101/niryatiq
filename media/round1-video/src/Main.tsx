import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { scene } from "./theme";
import { Captions, Chrome, Ground } from "./parts";
import { Chaos, Numbers, PS, Story } from "./scenes/Story";
import { Landing, Logo, Method, Principle, Stack } from "./scenes/Middle";
import { Demo } from "./scenes/Demo";
import { Close, Eval, Future } from "./scenes/End";

const At: React.FC<{ k: string; to?: string; children: React.ReactNode }> = ({ k, to, children }) => {
  const s = scene(k), e = scene(to ?? k);
  return <Sequence from={s.from} durationInFrames={e.to - s.from}>{children}</Sequence>;
};

export const Main: React.FC = () => (
  <AbsoluteFill>
    <Ground />
    <At k="story"><Story /></At>
    <At k="chaos"><Chaos /></At>
    <At k="numbers"><Numbers /></At>
    <At k="ps"><PS /></At>
    <At k="logo"><Logo /></At>
    <At k="landing"><Landing /></At>
    <At k="method"><Method /></At>
    <At k="principle"><Principle /></At>
    <At k="stack"><Stack /></At>
    <At k="d-start" to="d-ask"><Demo /></At>
    <At k="eval"><Eval /></At>
    <At k="future"><Future /></At>
    <At k="close"><Close /></At>
    <Chrome />
    <Captions hideIn={["logo", "principle", "close"]} />
    <Audio src={staticFile("mix.wav")} />
  </AbsoluteFill>
);
