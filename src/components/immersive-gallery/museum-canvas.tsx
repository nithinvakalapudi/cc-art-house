'use client';

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Selection, SelectiveBloom, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { ACESFilmicToneMapping, HalfFloatType, PCFShadowMap, SRGBColorSpace, Mesh, Vector3 } from 'three';
import { museumDpr, type MuseumQuality } from './museum-quality';
import type { WalkInput } from './gallery-scene';
import MuseumCamera from './museum-camera';
import { Environment } from '@react-three/drei';
import BlenderMuseum from './blender-museum';
import reviewLayout from './exhibition-review-layout.json';
import reviewV2Layout from './exhibition-review-v2-layout.json';
import exportedMuseum from './blender-layout.json';
import MuseumRooms from './museum-rooms';
import { EYE_HEIGHT, museumLayout } from './museum-layout';
import type { GalleryArtwork } from './immersive-gallery';

class RendererBoundary extends Component<{ fail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.fail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function MuseumCanvas({ artworks, walk, stop, cameraReset, free, moving, quality, blocked, reducedMotion, ready, fail, select, review, guidedReview, onMoving, onArrive }: {
  artworks: GalleryArtwork[];
  review?: false | 1 | 2;
  guidedReview?: boolean;
  walk: RefObject<WalkInput>;
  stop: number;
  cameraReset: number;
  free: boolean;
  moving: boolean;
  quality: MuseumQuality;
  blocked: boolean;
  reducedMotion: boolean;
  onMoving: (moving: boolean) => void;
  onArrive: (index: number) => void;
  ready: () => void;
  fail: () => void;
  select: (index: number) => void;
}) {
  const procedural = useMemo(() => new URLSearchParams(window.location.search).get('museum') === 'procedural' || artworks.length > exportedMuseum.artworkSlots.length, [artworks.length]);
  const doorOpen = useRef(true);
  const layout = useMemo(() => museumLayout(artworks, review === 2 ? reviewV2Layout : review ? reviewLayout : procedural ? undefined : exportedMuseum), [artworks, procedural, review]);
  const spawn: [number, number, number] = guidedReview ? [0,1.62,2.7] : review ? [.43,1.62,-6.10] : layout.data ? [0, EYE_HEIGHT, layout.data.spawn[2]] : [0, EYE_HEIGHT, 7.4];
  return <RendererBoundary fail={fail}>
    <Canvas dpr={1} shadows={!review && quality !== 'Low' ? { type: PCFShadowMap } : false}
      frameloop={(free || moving) && !blocked ? "always" : "demand"}
      camera={{ position: spawn, fov: review ? 50 : 53, near: .1, far: 65 }}
      gl={{ antialias: true, outputColorSpace: SRGBColorSpace, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.05, failIfMajorPerformanceCaveat: false, powerPreference: 'default' }}
      onCreated={({ gl, camera }) => {
        if (guidedReview) camera.lookAt(0,1.62,-5.22);
        else if (review === 2 && new URLSearchParams(location.search).get('view') === 'corridor') camera.lookAt(.35,1.62,-26);
        else if (review === 2 && window.innerWidth < 600) camera.lookAt(-4.196,1.65,-9.3);
        else if (review) camera.lookAt(-2.75,1.72,-10.13);
        gl.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        fail();
      }, { once: true }); }}>
      <Suspense fallback={null}>
        <MuseumResolution quality={quality}/>
        {review && <ReviewFrameCounter catalogueIndex={guidedReview ? stop - 1 : stop}/>}
        <Selection>
        {procedural && !review ? <MuseumRooms low={quality === 'Low'} high={quality === '4K' || quality === 'High'} layout={layout} selected={stop} onSelect={select} onReady={ready}/> : <>{!review && <Environment files="/museum/stone_pines_2k.hdr" environmentIntensity={0.38}/>}<BlenderMuseum review={review} layout={layout} selected={stop} onSelect={select} onReady={ready}/></>}
        {!review && !procedural && <MuseumPostProcessing quality={quality}/>}
        </Selection>
        <MuseumCamera guidedReview={guidedReview} doorOpen={doorOpen} layout={layout} stop={stop} reset={cameraReset} free={free} paused={blocked}
          reduced={reducedMotion} input={walk} onMoving={onMoving} onArrive={onArrive}/>
      </Suspense>
    </Canvas>
  </RendererBoundary>;
}

function ReviewFrameCounter({ catalogueIndex }: { catalogueIndex: number }) {
  const corner = useMemo(() => new Vector3(), []);
  const checks = useMemo(() => new URLSearchParams(location.search).get('qa') === '1', []);
  useFrame(({ gl, camera, scene }) => {
    const node = gl.domElement;
    node.dataset.walkPosition = camera.position.toArray().map(value => value.toFixed(3)).join(",");
    node.dataset.renderFrames = String(Number(node.dataset.renderFrames ?? 0) + 1);
    if (!checks) return;
    const frame = scene.getObjectByName('CatalogueFrame_' + catalogueIndex);
    const image = frame?.getObjectByName('CatalogueImage');
    const backing = frame?.children[0];
    if (!(image instanceof Mesh) || !(backing instanceof Mesh)) { delete node.dataset.frameCheck; return; }
    const dimensions = image.geometry.parameters;
    const source = image.material.map?.image;
    const frameSize = backing.geometry.parameters;
    camera.updateMatrixWorld();
    backing.updateWorldMatrix(true, false);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const x of [-1,1]) for (const y of [-1,1]) {
      corner.set(x * frameSize.width / 2, y * frameSize.height / 2, .021);
      backing.localToWorld(corner).project(camera);
      minX = Math.min(minX, corner.x); maxX = Math.max(maxX, corner.x);
      minY = Math.min(minY, corner.y); maxY = Math.max(maxY, corner.y);
    }
    node.dataset.frameCheck = JSON.stringify({ index: catalogueIndex, ratio: dimensions.width / dimensions.height,
      natural: source?.naturalWidth / source?.naturalHeight, bounds: [minX,minY,maxX,maxY] });
  });
  return null;
}

function MuseumResolution({ quality }: { quality: MuseumQuality }) {
  const { gl, size, setDpr, invalidate } = useThree();
  useEffect(() => {
    const context = gl.getContext();
    const limit = Math.min(gl.capabilities.maxTextureSize, context.getParameter(context.MAX_RENDERBUFFER_SIZE) as number);
    const economical = size.width < 800 || limit < 8192 || gl.capabilities.getMaxAnisotropy() < 8;
    function sync() {
      setDpr(museumDpr(size.width, size.height, window.devicePixelRatio, quality, limit, economical));
      invalidate();
    }
    sync();
    const density = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener('change', sync);
    return () => density.removeEventListener('change', sync);
  }, [gl, size.width, size.height, setDpr, invalidate, quality]);
  return null;
}

function MuseumPostProcessing({ quality }: { quality: MuseumQuality }) {
  const { gl, size } = useThree();
  const highQuality = quality === 'High' || quality === '4K';
  const supported = size.width >= 1000 && !window.matchMedia("(hover: none) and (pointer: coarse)").matches &&
    gl.capabilities.getMaxAnisotropy() >= 8 &&
    gl.extensions.has('EXT_color_buffer_float');
  if (!highQuality || !supported) return null;

  return <EffectComposer frameBufferType={HalfFloatType} multisampling={0}>
    <SelectiveBloom lights={[]} ignoreBackground intensity={0.20}
      luminanceThreshold={1.18} luminanceSmoothing={0.28}
      mipmapBlur radius={0.34} levels={4} resolutionScale={0.5}/>
    <ToneMapping mode={ToneMappingMode.ACES_FILMIC}/>
  </EffectComposer>;
}


