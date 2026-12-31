'use client';

import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Component, Suspense, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { BackSide, MathUtils, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { Exhibition, GalleryArtwork } from './immersive-gallery';
import layout from './blender-layout.json';

export type PanoramaRoom = Exhibition | 'Grand Entrance Lobby';

export const panoramaViews = {
  'Grand Entrance Lobby': { asset: 'lobby', depth: 1.8, yaw: 0 },
  'Heritage Hall': { asset: 'heritage', depth: 8.8, yaw: Math.PI / 2 },
  'Art Studio': { asset: 'studio', depth: 16.8, yaw: Math.PI / 2 },
  'Memory Room': { asset: 'memory', depth: 24.8, yaw: Math.PI / 2 },
} satisfies Record<PanoramaRoom, { asset: string; depth: number; yaw: number }>;

const panoramaRoute: readonly PanoramaRoom[] = ['Grand Entrance Lobby', 'Heritage Hall', 'Art Studio', 'Memory Room'];

type View = { yaw: number; pitch: number };

class PanoramaTextureLoader extends TextureLoader {
  load(url: string, onLoad?: Parameters<TextureLoader['load']>[1], onProgress?: Parameters<TextureLoader['load']>[2], onError?: Parameters<TextureLoader['load']>[3]) {
    const texture = super.load(url, onLoad, onProgress, onError);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }
}

function Photograph({ source, inner = false }: { source: string; inner?: boolean }) {
  const texture = useLoader(PanoramaTextureLoader, source);
  return <mesh rotation-y={-Math.PI / 2} scale-z={-1}>
    <sphereGeometry args={[inner ? 19 : 20, 64, 40]}/>
    <meshBasicMaterial map={texture} side={BackSide} toneMapped={false}/>
  </mesh>;
}

class PanoramaBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function CameraLook({ view, reduced, entry, exit }: {
  view: RefObject<View>; reduced: boolean; entry: number; exit: number;
}) {
  const elapsed = useRef(0);
  const departing = useRef(0);
  useFrame(({ camera }, delta) => {
    camera.rotation.order = 'YXZ';
    elapsed.current += delta;
    departing.current = exit ? departing.current + delta : 0;
    const arrival = 1 - MathUtils.smoothstep(elapsed.current, 0, .72);
    const departure = MathUtils.smoothstep(departing.current, .25, .95);
    camera.position.z = reduced ? 0 : entry * 2.2 * arrival + exit * 3.1 * departure;
    camera.position.y = reduced ? 0 : Math.sin(elapsed.current * 11) * .017 * Math.max(arrival, departure * (1 - departure));
    const smoothing = reduced ? 1 : 1 - Math.exp(-16 * delta);
    camera.rotation.y += (view.current.yaw - camera.rotation.y) * smoothing;
    camera.rotation.x += (view.current.pitch - camera.rotation.x) * smoothing;
  });
  return null;
}

function MountedArtwork({ source, width, height, inspect }: { source: string; width: number; height: number; inspect: () => void }) {
  const [image, setImage] = useState<Texture>();
  useEffect(() => {
    let mounted = true;
    const texture = new TextureLoader().load(source, loaded => {
      if (!mounted) return;
      loaded.colorSpace = SRGBColorSpace;
      setImage(loaded);
    }, undefined, () => { /* The catalogue hotspot remains available. */ });
    return () => { mounted = false; texture.dispose(); };
  }, [source]);
  const sourceImage = image?.image;
  if (!(sourceImage instanceof HTMLImageElement) || !sourceImage.naturalHeight) return null;
  const ratio = sourceImage.naturalWidth / sourceImage.naturalHeight;
  const fittedWidth = Math.min(width, height * ratio);
  return <mesh position-z={.012} onClick={event => { if (event.delta < 5) inspect(); }}>
    <planeGeometry args={[fittedWidth, fittedWidth / ratio]}/>
    <meshBasicMaterial map={image ?? null} toneMapped={false}/>
  </mesh>;
}

export default function MuseumPanorama({ room, artworks, inspect, reduced, navigate, entry, exit }: {
  room: PanoramaRoom;
  entry: number;
  exit: number;
  navigate: (room: PanoramaRoom | 'Garden') => void;
  artworks: GalleryArtwork[];
  inspect: (index: number) => void;
  reduced: boolean;
}) {
  const { asset, depth, yaw } = panoramaViews[room];
  const preview = `/museum/${asset}-panorama-preview.webp`;
  const full = `/museum/${asset}-panorama.webp`;
  const heading = entry ? entry > 0 ? 0 : Math.PI : yaw;
  const view = useRef({ yaw: heading, pitch: 0 });
  useEffect(() => {
    if (!exit) return;
    const target = exit < 0 ? 0 : Math.PI;
    const current = view.current.yaw;
    view.current.yaw = current + Math.atan2(Math.sin(target - current), Math.cos(target - current));
    view.current.pitch = 0;
  }, [exit]);
  const roomIndex = panoramaRoute.indexOf(room);
  const previous = (panoramaRoute[roomIndex - 1] ?? 'Garden') as PanoramaRoom | 'Garden';
  const next = panoramaRoute[roomIndex + 1];
  const previousDoor = layout.doorways[roomIndex - 1]?.z ?? layout.rooms[0].z[1];
  const nextDoor = layout.doorways[roomIndex]?.z;
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const slots = layout.artworkSlots.filter(slot => slot.name.startsWith(`ArtworkSurface_${room.replaceAll(' ', '_')}_`));
  const items = artworks.map((art, index) => ({ art, index })).filter(({ art }) => art.exhibition === room).slice(0, slots.length);
  useEffect(() => {
    useLoader.preload(PanoramaTextureLoader, full);
    const timer = window.setTimeout(() => {
      const destinations = room === 'Grand Entrance Lobby'
        ? Object.values(panoramaViews).filter(destination => destination.asset !== asset)
        : [next, previous].flatMap(destination => destination && destination !== 'Garden' ? [panoramaViews[destination]] : []);
      for (const destination of destinations) {
        useLoader.preload(PanoramaTextureLoader, `/museum/${destination.asset}-panorama-preview.webp`);
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [asset, full, next, previous, room]);
  function turn(x: number, y: number) {
    view.current.yaw += x;
    view.current.pitch = MathUtils.clamp(view.current.pitch + y, -1.18, 1.18);
  }

  return <div className="museum-stage museum-panorama" data-walking={!!exit} tabIndex={0} role="region" aria-label={`${room} panorama`}
    onKeyDown={event => {
      if (exit || event.target !== event.currentTarget) return;
      const directions = { ArrowLeft: [.18, 0], ArrowRight: [-.18, 0], ArrowUp: [0, .14], ArrowDown: [0, -.14] };
      const direction = directions[event.key as keyof typeof directions];
      if (direction) { event.preventDefault(); turn(direction[0], direction[1]); }
    }}
    onPointerDown={event => {
      if (exit || pointer.current || event.button !== 0 || (event.target as Element).closest('button, a')) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }}
    onPointerMove={event => {
      const previous = pointer.current;
      if (exit || previous?.id !== event.pointerId) return;
      turn((event.clientX - previous.x) * .005, (event.clientY - previous.y) * .005);
      pointer.current = { id: previous.id, x: event.clientX, y: event.clientY };
    }}
    onLostPointerCapture={event => { if (pointer.current?.id === event.pointerId) pointer.current = null; }}>
    <div className="museum-panorama-overlay" ref={setOverlay}/>
    {overlay && <PanoramaBoundary fallback={<p role="status" className="museum-loading">The panorama couldn’t open. You can browse the artwork below.</p>}>
      <Canvas camera={{ fov: 62, position: [0, 0, 0], rotation: [0, heading, 0] }}
        dpr={[1, 1.75]} fallback={<p role="status">This device can browse artworks in Gallery View.</p>}>
        <CameraLook view={view} reduced={reduced} entry={entry} exit={exit}/>
        <Suspense fallback={null}><Photograph source={preview}/></Suspense>
        <PanoramaBoundary><Suspense fallback={null}><Photograph source={full} inner/></Suspense></PanoramaBoundary>
        <Html portal={{ current: overlay }} center position={[0, -.3, previousDoor + depth]}>
          <button className="museum-panorama-door" onClick={() => navigate(previous)}>To {previous}</button>
        </Html>
        {next && nextDoor !== undefined && <Html portal={{ current: overlay }} center position={[0, -.3, nextDoor + depth]}>
          <button className="museum-panorama-door" onClick={() => navigate(next)}>To {next}</button>
        </Html>}
        {items.map(({ art, index }, position) => {
          const [x, y, z] = slots[position].center;
          return <group key={art.id} position={[x, y - 1.69, z + depth]} rotation-y={x < 0 ? Math.PI / 2 : -Math.PI / 2}>
            <MountedArtwork source={art.image} width={slots[position].size[0]} height={slots[position].size[1]} inspect={() => inspect(index)}/>
            <Html portal={{ current: overlay }} center position={[0, -slots[position].size[1] / 2 - .16, .04]}>
            <button className="museum-panorama-art" onClick={() => inspect(index)} aria-label={`Inspect ${art.title} in ${room}`}>
              <span aria-hidden="true">+</span>
            </button>
          </Html></group>;
        })}
      </Canvas>
    </PanoramaBoundary>}
    <p className="museum-panorama-hint">{room} · Drag, swipe or use arrow keys to look around</p>
  </div>;
}
