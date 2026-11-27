import React from 'react';
import { Composition } from 'remotion';
import { Land, LAND_FRAMES } from './Land';
import { Port, PORT_FRAMES } from './Port';
export const Root: React.FC = () => (
  <>
    <Composition id="Land" component={Land} durationInFrames={LAND_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="Port" component={Port} durationInFrames={PORT_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
