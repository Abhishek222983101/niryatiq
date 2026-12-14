import React from "react";
import { Composition } from "remotion";
import { Main } from "./Main";
import T from "./timeline.json";
export const Root: React.FC = () => (
  <Composition id="Main" component={Main} durationInFrames={T.frames} fps={30} width={1920} height={1080} />
);
