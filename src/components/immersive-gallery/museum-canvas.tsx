'use client';

import { Component, Suspense, useMemo, type ReactNode, type RefObject } from 'react';
import { Canvas } from '@react-three/fiber';
import type { WalkInput } from './gallery-scene';
import MuseumCamera from './museum-camera';
import MuseumRooms from './museum-rooms';
import { EYE_HEIGHT, museumLayout } from './museum-layout';
import type { GalleryArtwork } from './immersive-gallery';

class RendererBoundary extends Component<{ fail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.fail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function MuseumCanvas({ artworks, walk, stop, cameraReset, free, low, blocked, reducedMotion, ready, fail, select, onMoving, onArrive }: {
  artworks: GalleryArtwork[];
  walk: RefObject<WalkInput>;
  stop: number;
  cameraReset: number;
  free: boolean;
  low: boolean;
  blocked: boolean;
  reducedMotion: boolean;
  onMoving: (moving: boolean) => void;
  onArrive: (index: number) => void;
  ready: () => void;
  fail: () => void;
  select: (index: number) => void;
}) {
  const layout = useMemo(() => museumLayout(artworks), [artworks]);
  return <RendererBoundary fail={fail}>
    <Canvas dpr={low ? .8 : [1, 1.25]}
      frameloop={free && !blocked ? "always" : "demand"}
      camera={{ position: [0, EYE_HEIGHT, 7.4], fov: 53, near: .1, far: 65 }}
      gl={{ antialias: !low, failIfMajorPerformanceCaveat: false, powerPreference: 'default' }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        fail();
      }, { once: true })}>
      <Suspense fallback={null}>
        <MuseumRooms low={low} layout={layout} selected={stop} onSelect={select} onReady={ready}/>
        <MuseumCamera layout={layout} stop={stop} reset={cameraReset} free={free} paused={blocked}
          reduced={reducedMotion} input={walk} onMoving={onMoving} onArrive={onArrive}/>
      </Suspense>
    </Canvas>
  </RendererBoundary>;
}
