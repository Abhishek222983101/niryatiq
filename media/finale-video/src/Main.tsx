import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { scene } from "./theme";
import { Captions, Chrome, Ground } from "./parts";
import { Cost, Papers, PS, Retype, Route } from "./scenes/Story";
import { Agents, Landing, Logo, Principle } from "./scenes/Middle";
import { Demo } from "./scenes/Demo";
import { Close, Page, Proof, Xport } from "./scenes/End";

const At: React.FC<{ k: string; to?: string; children: React.ReactNode }> = ({ k, to, children }) => {
  const s = scene(k), e = scene(to ?? k);
  return <Sequence from={s.from} durationInFrames={e.to - s.from}>{children}</Sequence>;
};
// scenes read the absolute frame themselves (useCurrentFrame() + scene start), so each Sequence only bounds them in time

export const Main: React.FC = () => (
  <AbsoluteFill>
    <Ground />
    <At k="route"><Route /></At>
    <At k="papers"><Papers /></At>
    <At k="retype"><Retype /></At>
    <At k="cost"><Cost /></At>
    <At k="ps"><PS /></At>
    <At k="logo"><Logo /></At>
    <At k="landing"><Landing /></At>
    <At k="agents"><Agents /></At>
    <At k="principle"><Principle /></At>
    <At k="d-drop" to="d-ask"><Demo /></At>
    <At k="xport"><Xport /></At>
    <At k="x-docspage"><Page k="x-docspage" src="x-docspage" url="niryatiqai.vercel.app/docs/xportpro" label="The integration guide · 10 commands" win={13} /></At>
    <At k="x-arch"><Page k="x-arch" src="x-arch" url="niryatiqai.vercel.app/architecture" label="Live architecture" win={13} /></At>
    <At k="proof"><Proof /></At>
    <At k="close"><Close /></At>
    <Chrome />
    <Captions hideIn={["logo", "principle", "close"]} />
    <Audio src={staticFile("mix.wav")} />
  </AbsoluteFill>
);
