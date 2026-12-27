'use client';

import { Component, Suspense, type ReactNode, type RefObject } from 'react';
import { Canvas } from '@react-three/fiber';
import GalleryScene, { type WalkInput } from './gallery-scene';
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
  return <RendererBoundary fail={fail}>
    <Canvas dpr={low ? .8 : [1, 1.25]}
      frameloop={free && !blocked ? "always" : "demand"}
      camera={{ position: [0, 1.72, 9], fov: low ? 58 : 54, near: .1, far: 65 }}
      gl={{ antialias: !low, failIfMajorPerformanceCaveat: false, powerPreference: 'default' }}
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        fail();
      }, { once: true })}>
      <Suspense fallback={null}>
        <GalleryScene artworks={artworks} compactMuseum cameraReset={cameraReset} targetStop={stop} focusedStop={stop} manual={free}
          walkInput={walk} paused={blocked} mobileQuality={low} atmosphere="day"
          reducedMotion={reducedMotion} transitionDuration={1.8} onReady={ready}
          onMoving={onMoving} onArrive={onArrive} onSelect={select}/>
      </Suspense>
    </Canvas>
  </RendererBoundary>;
}
