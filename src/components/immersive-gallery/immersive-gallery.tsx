'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CircleHelp, Compass, Grid2X2, LogOut, Maximize, Play, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Lotus from '@/components/brand-lotus';
import BotanicalLeafDecoration from '@/components/botanical-leaf-decoration';
import { WishlistButton } from '@/components/wishlist';
import { AddToCartButton } from '@/components/cart-store';
const priceLabel = (value: number) => value > 0 ? `₹${value.toLocaleString('en-IN')}` : 'Price on request';
import type { WalkInput } from './gallery-scene';
import './museum.css';
import { museumQualities, type MuseumQuality } from './museum-quality';

import ArtworkInspection from './artwork-inspection';
import ReferenceTour from './reference-tour';
import PhotographicApproach from './photographic-approach';

const MuseumCanvas = dynamic(() => import('./museum-canvas'), { ssr: false });
export type Exhibition = 'Heritage Hall' | 'Art Studio' | 'Memory Room';
export type GalleryArtwork = {
  id: string; slug?: string; title: string; artist: string; description: string; medium: string;
  dimensions: string; price: number; available: boolean; image: string; purchasable: boolean;
  exhibition?: Exhibition; personalized?: boolean;
};
import type { PanoramaRoom } from './museum-panorama';
const MuseumPanorama = dynamic(() => import('./museum-panorama'), { ssr: false });
const lobby = 'Grand Entrance Lobby';
const panoramaRoute: PanoramaRoom[] = [lobby, 'Heritage Hall', 'Art Studio', 'Memory Room'];
type Mode = 'reference' | 'photo-guided' | 'photo-free' | 'panorama' | 'entrance' | 'tour' | 'free' | 'collection';
const exhibitions: Exhibition[] = ['Heritage Hall', 'Art Studio', 'Memory Room'];

export default function ImmersiveGallery({ artworks, autoAdvanceMs }: { artworks: GalleryArtwork[]; autoAdvanceMs: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>('entrance');
  const [closeup, setCloseup] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [arrived, setArrived] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [index, setIndex] = useState(0);
  const [room, setRoom] = useState<Exhibition>();
  const [routeTarget, setRouteTarget] = useState<PanoramaRoom>();
  const [roomEntry, setRoomEntry] = useState(0);
  const [roomExit, setRoomExit] = useState(0);
  const [panoramaRoom, setPanoramaRoom] = useState<PanoramaRoom>(lobby);
  const [photoReady, setPhotoReady] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [review, setReview] = useState<false | 1 | 2>(false);
  const [cleanReview, setCleanReview] = useState(false);
  const [walkRoom, setWalkRoom] = useState(0);
  const [manualOverride, setManualOverride] = useState(false);
  const [retryScene, setRetryScene] = useState(0);
  const [inside, setInside] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [quality, setQuality] = useState<MuseumQuality>('Auto');
  const [reduced, setReduced] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cameraReset, resetCamera] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const detail = useRef<HTMLDialogElement>(null);
  const walk = useRef<WalkInput>({ keys: new Set(), x: 0, z: 0, yaw: 0, pitch: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const isPhoto = mode === 'photo-guided' || mode === 'photo-free';
  const is3D = mode === 'tour' || mode === 'free';
  const guidedReview = review === 2 && mode === 'tour';
  const walkArtwork = walkRoom - 1;
  const walkExhibition = artworks[walkArtwork]?.exhibition ?? lobby;
  const shownIndex = guidedReview ? (walkArtwork < 0 ? null : walkArtwork) : mode === 'tour' && !detailsOpen ? arrived : index;
  const current = shownIndex === null ? undefined : artworks[shownIndex];
  const [previewShell, setPreviewShell] = useState(false);
  const dedicated = previewShell || !!review;
  const navigating = guidedReview ? moving || arrived !== walkRoom : mode === 'tour' && (moving || arrived !== index);
  const roomItems = artworks.map((art, position) => ({ art, position })).filter(item => mode === 'panorama' ? item.art.exhibition === panoramaRoom : mode !== 'collection' || !room || item.art.exhibition === room);
  const position = roomItems.findIndex(item => item.position === index);

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === root.current);
    const queryParams = new URLSearchParams(location.search);
    const requested = queryParams.get('art');
    const match = artworks.findIndex(art => art.id === requested || art.slug === requested);
    const frame = requestAnimationFrame(() => {
      update();
      syncFullscreen();
      const version = queryParams.get('museum');
      if (version === 'exhibition-review-v1' || version === 'exhibition-review-v2') {
        setPreviewShell(true);
        setReview(version.endsWith('2') ? 2 : 1);
        setCleanReview(queryParams.get('capture') === '1');
        setInside(true);
        const focal = artworks.findIndex(art => /meenakshi/i.test(art.title));
        if (focal >= 0) setIndex(focal);
        const view = queryParams.get('view');
        setMode(version.endsWith('2') && view === 'walk' ? 'tour' : version.endsWith('2') && view === 'auto' ? 'reference' : 'free');
        return;
      }
      if (match >= 0) { setIndex(match); setMode('collection'); }
    });
    query.addEventListener('change', update);
    const syncVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', syncVisibility);
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      cancelAnimationFrame(frame);
      query.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', syncVisibility);
      document.removeEventListener('fullscreenchange', syncFullscreen);
    };
  }, [artworks]);

  useEffect(() => {
    if (!isPhoto) return;
    const preview = new window.Image();
    preview.onload = () => setPhotoReady(true);
    preview.onerror = () => setPhotoFailed(true);
    preview.src = '/museum/lobby-panorama-preview.webp';
    return () => { preview.onload = null; preview.onerror = null; };
  }, [isPhoto]);

  const recover = useCallback(() => {
    setFailed(true);
    setMoving(false);
    setReady(false);
    setMode('collection');
  }, []);
  const markReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (!is3D || ready) return;
    const timeout = window.setTimeout(recover, 90000);
    return () => clearTimeout(timeout);
  }, [is3D, ready, recover, retryScene]);

  useEffect(() => {
    if (guidedReview) {
      if (!ready || navigating || hidden || paused || detailsOpen || helpOpen || reduced || walkRoom >= artworks.length) return;
      const timer = window.setTimeout(() => setWalkRoom(value => value + 1), 3300);
      return () => window.clearTimeout(timer);
    }
    if (mode !== 'tour' || !ready || navigating || hidden || paused || detailsOpen || helpOpen || reduced || index >= artworks.length - 1) return;
    const timeout = window.setTimeout(() => setIndex(value => value + 1), autoAdvanceMs);
    return () => clearTimeout(timeout);
  }, [mode, guidedReview, walkRoom, ready, navigating, hidden, paused, detailsOpen, helpOpen, reduced, index, artworks.length, autoAdvanceMs]);

  function start3DWalk() {
    setFailed(false);
    setReview(2);
    setInside(true);
    setCleanReview(false);
    setReady(false);
    setManualOverride(false);
    setPaused(false);
    setArrived(null);
    setIndex(0);
    setWalkRoom(0);
    setMode('tour');
  }

  function retryWalk() {
    if (!review) { enter('tour', 'Low'); return; }
    setQuality('Low');
    setReady(false);
    setFailed(false);
    setManualOverride(false);
    setPaused(false);
    setInside(true);
    setArrived(null);
    setRetryScene(value => value + 1);
    setMode(new URLSearchParams(location.search).get('view') === 'walk' ? 'tour' : 'free');
  }

  function enter(next: Mode, nextQuality = quality) {
    if (next === mode && isPhoto) return;
    if (next === 'photo-guided' || next === 'photo-free') {
      setPhotoReady(false);
      setPhotoFailed(false);
      setFailed(false);
    }
    if ((next === 'tour' || next === 'free') && !is3D) {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) { recover(); return; }
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      setInside(false);
      setReady(false);
      setFailed(false);
    }
    if (next === 'tour' && mode !== 'tour') setArrived(null);
    if (next !== 'free') { setReview(false); setCleanReview(false); }
    setManualOverride(false);
    setRouteTarget(undefined);
    setRoomEntry(0);
    setRoomExit(0);
    setQuality(nextQuality);
    setRoom(undefined);
    setPaused(false);
    setMode(next);
  }

  useEffect(() => {
    if (mode !== 'free' && !(review === 2 && mode === 'tour')) return;
    stage.current?.focus({ preventScroll: true });
    const input = walk.current;
    const keys = input.keys;
    const down = (e: KeyboardEvent) => {
      if (detailsOpen || help.current?.open || e.ctrlKey || e.altKey || e.metaKey ||
          e.target instanceof Element && e.target.closest('button, a, input, select, textarea, [contenteditable]')) return;
      const key = e.key.toLowerCase();
      if (!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) return;
      e.preventDefault();
      if (review === 2 && mode === 'tour') { setManualOverride(true); setPaused(true); }
      keys.add(key);
    };
    const up = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); };
    const clear = () => { keys.clear(); input.x = input.z = input.pitch = input.yaw = 0; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      clear();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, [mode, detailsOpen, review]);

  function approachArtwork(next: number) {
    setIndex(next);
    resetCamera(value => value + 1);
  }
  function openDetails(next: number) {
    setIndex(next);
    setCloseup(false);
    setShareStatus('');
    setDetailsOpen(true);
    detail.current?.showModal();
  }
  function setExhibition(next?: Exhibition) {
    setRoom(next);
    const first = artworks.findIndex(art => !next || art.exhibition === next);
    if (first >= 0) setIndex(first);
  }
  useEffect(() => {
    if (mode !== 'panorama' || !routeTarget || panoramaRoom === routeTarget) return;
    const from = panoramaRoute.indexOf(panoramaRoom);
    const direction = Math.sign(panoramaRoute.indexOf(routeTarget) - from);
    const next = reduced ? routeTarget : panoramaRoute[from + direction];
    let stopped = false;
    let arrival: number | undefined;
    const timer = window.setTimeout(async () => {
      const index = panoramaRoute.indexOf(next);
      const preview = new window.Image();
      preview.src = `/museum/${['lobby', 'heritage', 'studio', 'memory'][index]}-panorama-preview.webp`;
      try { await preview.decode(); } catch { /* Room fallback handles a missing preview. */ }
      if (stopped) return;
      setRoomExit(reduced ? 0 : -direction);
      arrival = window.setTimeout(() => {
        setRoomEntry(reduced ? 0 : direction);
        setPanoramaRoom(next);
        setRoomExit(0);
        if (next === routeTarget) setRouteTarget(undefined);
      }, reduced ? 0 : 980);
    }, roomEntry && !reduced ? 760 : 0);
    return () => { stopped = true; window.clearTimeout(timer); window.clearTimeout(arrival); };
  }, [mode, panoramaRoom, reduced, roomEntry, routeTarget]);

  function visitPanorama(destination: PanoramaRoom | 'Garden') {
    if (routeTarget) return;
    if (destination === 'Garden') {
      enter('photo-free');
      return;
    }
    setRouteTarget(destination);
  }
  function step(direction: number) {
    if (guidedReview) { setWalkRoom(value => Math.max(0, Math.min(artworks.length, value + direction))); return; }
    if (!roomItems.length) return;
    setIndex(roomItems[(position + direction + roomItems.length) % roomItems.length].position);
    if (mode === 'free') { resetCamera(value => value + 1); }
  }
  async function shareArtwork() {
    if (!current) return;
    const url = new URL('/gallery', location.origin);
    url.searchParams.set('art', current.slug || current.id);
    try {
      await navigator.clipboard.writeText(url.href);
      setShareStatus('Artwork link copied.');
    } catch {
      setShareStatus(url.href);
    }
  }
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === root.current) await document.exitFullscreen();
      else await root.current?.requestFullscreen?.();
    } catch { /* Fullscreen can be disabled by the browser or embedding policy. */ }
  };

  return <section ref={root} className="museum" data-immersive={is3D} data-dedicated={dedicated} aria-label="CC Art Works Virtual Museum">
    <header className="museum-header">
      <Link className="museum-brand" href="/"><Lotus/> <span>CC Art Works.</span></Link>
      <span className="museum-room">{dedicated ? (is3D && !cleanReview ? <select aria-label="Jump to exhibition" value={guidedReview ? walkExhibition : current?.exhibition ?? lobby} onChange={event => {
        if (event.target.value === lobby) { start3DWalk(); setRetryScene(value => value + 1); return; }
        const exhibition = event.target.value as Exhibition;
        setExhibition(exhibition);
        if (guidedReview) setWalkRoom(artworks.findIndex(art => art.exhibition === exhibition) + 1);
        else resetCamera(value => value + 1);
      }}>
        <option>{lobby}</option>
        {exhibitions.filter(item => artworks.some(art => art.exhibition === item)).map(item => <option key={item}>{item}</option>)}
      </select> : <strong>Virtual Museum</strong>) : <>Virtual Museum{mode === 'panorama' ? <> / <strong>{panoramaRoom}</strong></> : mode !== 'entrance' && !isPhoto && current?.exhibition && <> / <strong>{current.exhibition}</strong></>}</>}</span>
      <div className="museum-header-actions">
        <button type="button" onClick={() => { walk.current.keys.clear(); setHelpOpen(true); help.current?.showModal(); }} aria-label="Museum help"><CircleHelp size={19}/><span>Help</span></button>
        <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}><Maximize size={18}/><span>{fullscreen ? 'Exit fullscreen' : 'Fullscreen'}</span></button>
        <Link className="museum-primary" href="/shop"><LogOut size={18}/> Exit</Link>
      </div>
    </header>

    <div className="museum-intro">
      <BotanicalLeafDecoration className="museum-intro-leaf"/>
      <h1>Virtual Museum</h1>
      <p>Discover our handmade art, one masterpiece at a time.</p>
    </div>
    {mode === 'entrance' && <div className="museum-entrance">
      <Image className="museum-entrance-preview" src="/museum/photographic-entrance.webp"
        alt="Raised limestone pavilion with a carved lotus, open walnut doors and landscaped courtyard"
        width={1672} height={941} sizes="100vw" priority/>
      <div className="museum-entrance-actions">
      <div className="museum-modes">
        <button className="museum-primary" onClick={() => enter('photo-guided')}><Play size={18}/> Start Guided Tour</button>
        <button onClick={() => enter('photo-free')}><Compass size={18}/> Explore Freely</button>
        <button onClick={() => enter('collection')}><Grid2X2 size={18}/> Browse artworks</button>
        <button onClick={() => enter('free')}>3D Walkthrough</button>
      </div></div>
    </div>}

    {isPhoto && <div className="museum-stage museum-tour-arrival">
      <PhotographicApproach key={mode} guided={mode === 'photo-guided'} ready={photoReady}
        reduced={reduced} paused={hidden || helpOpen} onEnter={() => {
          setPanoramaRoom(lobby);
          setMode('panorama');
        }}/>
      {photoFailed && <div className="museum-moving" role="status">The lobby couldn’t load. <button onClick={() => enter('collection')}>Browse artworks</button></div>}
    </div>}
    {mode === 'panorama' && <>
      <MuseumPanorama key={panoramaRoom} room={panoramaRoom} artworks={artworks} inspect={openDetails} reduced={reduced} navigate={visitPanorama} entry={roomEntry} exit={roomExit}/>
      <nav className="museum-exhibitions" aria-label="Museum rooms" aria-busy={!!routeTarget}>
        {panoramaRoom === lobby && <button onClick={() => enter('photo-free')}>Back to garden</button>}
        {panoramaRoute.filter(destination => destination !== panoramaRoom && (
          panoramaRoom === lobby || destination === lobby ||
          Math.abs(panoramaRoute.indexOf(destination) - panoramaRoute.indexOf(panoramaRoom)) === 1
        )).map(destination => <button key={destination} disabled={!!routeTarget} onClick={() => visitPanorama(destination)}>{destination}</button>)}
      </nav>
      {!!roomItems.length && <nav className="museum-exhibitions" aria-label={panoramaRoom + ' artworks'}>
        {roomItems.map(({ art, position }) => <button key={art.id} onClick={() => openDetails(position)}>{art.title}</button>)}
      </nav>}
    </>}

    {mode === 'reference' && <ReferenceTour reduced={reduced} onWalk={start3DWalk} onFullscreen={toggleFullscreen}/>}
    {is3D && <div ref={stage} className="museum-stage" tabIndex={-1} role="region" aria-label="Museum walking area" onPointerDown={e => {
      if (inside && (mode === 'free' || (review === 2 && mode === 'tour')) && !detailsOpen) drag.current = { x: e.clientX, y: e.clientY };
    }} onPointerMove={e => {
      if (!drag.current || !e.buttons) return;
      const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        if (Math.hypot(dx, dy) < 5) return;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      if (review === 2 && mode === 'tour') { setManualOverride(true); setPaused(true); }
      walk.current.yaw += dx * .003;
      walk.current.pitch += dy * .003;
      drag.current = { x: e.clientX, y: e.clientY };
    }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <MuseumCanvas key={retryScene} review={review} moving={moving} cameraReset={cameraReset} artworks={artworks} walk={walk} stop={guidedReview ? walkRoom : index} guidedReview={guidedReview} free={mode === 'free' || manualOverride}
        blocked={cleanReview || !inside || detailsOpen || helpOpen || hidden || (mode === 'tour' && paused && !manualOverride)} onMoving={setMoving} onArrive={setArrived} reducedMotion={reduced} quality={quality} ready={markReady} fail={recover} select={approachArtwork}/>
      {!inside && <PhotographicApproach guided={mode === 'tour'} ready={ready} reduced={reduced}
        paused={hidden || helpOpen} onEnter={() => {
          walk.current.keys.clear();
          walk.current.x = walk.current.z = walk.current.yaw = walk.current.pitch = 0;
          setInside(true);
          stage.current?.focus({ preventScroll: true });
        }}/>}
      <div hidden={cleanReview || dedicated} className="museum-stage-toolbar" onPointerDown={event => event.stopPropagation()}>
        <select aria-label="Jump to exhibition" value={current?.exhibition || ''} onChange={event => {
          const exhibition = event.target.value as Exhibition;
          setExhibition(exhibition);
          if (guidedReview) setWalkRoom(Math.max(0, artworks.findIndex(art => art.exhibition === exhibition) + 1));
          setPaused(false);
          if (mode === 'free') resetCamera(value => value + 1);
        }}>
          {exhibitions.filter(item => artworks.some(art => art.exhibition === item)).map(item => <option key={item} value={item}>{item}</option>)}
        </select>
        {!dedicated && <button aria-label={fullscreen ? 'Exit gallery fullscreen' : 'Make gallery fullscreen'} onClick={toggleFullscreen}><Maximize size={18}/></button>}
      </div>
      {!dedicated && inside && ready && navigating && <div className={guidedReview ? "museum-moving museum-guided-status" : "museum-moving"} role="status">{guidedReview ? 'Walking to ' + walkExhibition + '…' : 'Moving to artwork…'}</div>}
      {inside && !ready && <div className="museum-loading"><Lotus/><p role="status">Preparing the 3D gallery…</p><button onClick={() => enter('collection')}>Browse Gallery View</button></div>}

      {!cleanReview && inside && ready && (mode === 'free' || manualOverride) && <div className="museum-joystick" aria-hidden="true"
        onPointerDown={event => {
          event.stopPropagation();
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          event.stopPropagation();
          const element = event.currentTarget;
          if (!element.hasPointerCapture(event.pointerId)) return;
          const bounds = element.getBoundingClientRect();
          const x = (event.clientX - bounds.left - bounds.width / 2) / 23;
          const y = (event.clientY - bounds.top - bounds.height / 2) / 23;
          const radius = Math.max(1, Math.hypot(x, y));
          if (review === 2 && mode === 'tour') { setManualOverride(true); setPaused(true); }
          walk.current.x = x / radius;
          walk.current.z = -y / radius;
          element.style.setProperty('--stick-x', `${23 * x / radius}px`);
          element.style.setProperty('--stick-y', `${23 * y / radius}px`);
        }}
        onLostPointerCapture={event => {
          walk.current.x = walk.current.z = 0;
          event.currentTarget.style.removeProperty('--stick-x');
          event.currentTarget.style.removeProperty('--stick-y');
        }}><span/></div>}
      {!cleanReview && inside && ready && (mode === 'free' || manualOverride) && <button className="museum-move" aria-label="Hold to walk forward" onPointerDown={e => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        if (review === 2 && mode === 'tour') { setManualOverride(true); setPaused(true); }
        walk.current.z = 1;
      }} onLostPointerCapture={() => { walk.current.z = 0; }} onKeyDown={e => {
        if (e.key === ' ' || e.key === 'Enter') walk.current.z = 1;
      }} onKeyUp={() => { walk.current.z = 0; }} onBlur={() => { walk.current.z = 0; }}>{moving && !guidedReview ? 'Walking to the lobby...' : 'Walk forward'}</button>}
    </div>}

    {mode === 'collection' && <div className="museum-collection">
      <h1>Gallery View</h1>
      {failed && <div className="museum-recovery" role="status"><p>The walkthrough couldn’t load. Retry in 3D or browse the artworks below.</p><button onClick={retryWalk}>Retry 3D at lower quality</button></div>}
      <nav className="museum-exhibitions" aria-label="Exhibitions">
        <button aria-pressed={!room} onClick={() => setExhibition()}>All exhibitions</button>
        {exhibitions.filter(item => artworks.some(art => art.exhibition === item)).map(item => <button key={item} aria-pressed={room === item} onClick={() => setExhibition(item)}>{item}</button>)}
      </nav>
      {current && <p aria-live="polite">Selected artwork: {current.title} <button onClick={() => openDetails(index)}>View details</button></p>}
      <div className="museum-grid">{roomItems.map(({ art, position }) => <article key={art.id}>
        <button className="museum-art-image" onClick={() => openDetails(position)} aria-label={`Inspect ${art.title}`}><Image src={art.image} alt={art.title} width={640} height={640} sizes="(max-width: 600px) 45vw, 280px"/></button>
        <p className="museum-eyebrow">{art.exhibition}</p><h2>{art.title}</h2><p>{availability(art)}</p>
        <MuseumActions art={art}/>
      </article>)}</div>
      {!roomItems.length && <p>No artworks are on display in this exhibition yet.</p>}
    </div>}

    {dedicated && is3D && <footer className="museum-dock" aria-label="Museum controls">
      <div className="museum-dock-art museum-selection">
        <div>
          <strong>{current?.title ?? (guidedReview ? 'Tour starting point' : 'Explore the museum')}</strong>
          <span className="museum-dock-count" aria-live="polite">{current ? String((shownIndex ?? 0) + 1).padStart(2,'0') + ' / ' + String(artworks.length).padStart(2,'0') : 'Entrance'}</span>
        </div>
        {!cleanReview && current && <button disabled={moving} onClick={() => openDetails(shownIndex ?? index)}>View Artwork Details</button>}
      </div>
      <div className="museum-dock-tools">
        <div className="museum-dock-transport">
          <button aria-label="Previous artwork" disabled={guidedReview ? walkRoom === 0 : !roomItems.length} onClick={() => step(-1)}><ArrowLeft size={19}/></button>
          {guidedReview && !reduced && <button onClick={() => {
            if (manualOverride) { setManualOverride(false); resetCamera(value => value + 1); }
            setPaused(value => !value);
          }}>{paused ? 'Resume' : 'Pause'}</button>}
          <button aria-label="Next artwork" disabled={guidedReview ? walkRoom >= artworks.length : !roomItems.length} onClick={() => step(1)}><ArrowRight size={19}/></button>
        </div>
        {guidedReview && !manualOverride && <button onClick={() => { setManualOverride(true); setPaused(true); }}>Take control</button>}
        {guidedReview && manualOverride && reduced && <button onClick={() => {setManualOverride(false);resetCamera(value => value + 1);}}>Resume route</button>}
        <select aria-label="Museum mode" value="" onChange={event => {
          const next = event.target.value;
          if (next === 'auto') { start3DWalk(); return; }
          if (next === 'reference') { setMode('reference'); setManualOverride(false); return; }
          enter(next as Mode);
        }}>
          <option value="" disabled>Choose a mode</option>
          <option value="auto">3D Auto Walk</option>
          <option value="free">Free Walk</option>
          <option value="reference">Reference Image Tour</option>
          <option value="photo-guided">Panorama Tour</option>
          <option value="photo-free">Explore the Garden</option>
          <option value="collection">Gallery View</option>
        </select>
      </div>
    </footer>}
    {(!dedicated || !is3D) && mode !== 'entrance' && mode !== 'reference' && <footer className="museum-controls">
      {is3D && current && <div className="museum-selection">
        <div><div><strong>{current.title}</strong><p>Artwork {(shownIndex ?? 0) + 1} of {artworks.length}</p></div>{review && !cleanReview && <button className="museum-primary" disabled={moving} onClick={() => openDetails(shownIndex ?? index)}>View Artwork Details</button>}{!review && current.purchasable && <WishlistButton id={current.id} compact/>}</div>
        {!review && <button className="museum-primary museum-info" disabled={moving || navigating} onClick={() => openDetails(shownIndex ?? index)}>View Artwork Details</button>}
      </div>}
      <div className="museum-modes">
        <button aria-pressed={mode === 'photo-guided'} onClick={() => enter('photo-guided')}><Play size={17}/> Guided Tour</button>
        <button aria-pressed={mode === 'photo-free'} onClick={() => enter('photo-free')}><Compass size={17}/> Explore arrival</button>
        <button aria-pressed={mode === 'free'} onClick={() => enter('free')}>3D Walkthrough</button>
        <button aria-pressed={mode === 'collection'} onClick={() => enter('collection')}><Grid2X2 size={17}/> Gallery View</button>
      </div>
      {review === 2 && <button onClick={() => { setMode('reference'); setManualOverride(false); }}>Auto Walk · Reference images</button>}
      {review === 2 && mode === 'free' && <button onClick={start3DWalk}>Interactive 3D Auto Walk</button>}
      {guidedReview && !manualOverride && <button onClick={() => { setManualOverride(true); setPaused(true); }}>Take control</button>}
      {mode === 'tour' && !reduced && (navigating || (guidedReview ? walkRoom < artworks.length : index < artworks.length - 1)) && <button onClick={() => { if (manualOverride) { setManualOverride(false); resetCamera(value => value + 1); } setPaused(value => !value); }}>{paused ? 'Resume' : 'Pause'}</button>}
      <div className="museum-steps">
        {mode === 'free' && <button aria-label="Reset view" onClick={() => { setPaused(false); resetCamera(value => value + 1); }}><RotateCcw size={17}/></button>}
        <button disabled={!roomItems.length} aria-label="Previous artwork" onClick={() => { setPaused(false); step(-1); }}><ArrowLeft size={18}/></button>
        <span className="museum-progress-label" aria-live="polite">{is3D && current ? current.artist : navigating ? 'Moving…' : position >= 0 ? `Artwork ${position + 1} of ${roomItems.length}` : 'No artworks'}</span>
        <button disabled={!roomItems.length} aria-label="Next artwork" onClick={() => { setPaused(false); step(1); }}><ArrowRight size={18}/></button>
      </div>
    </footer>}

    <dialog ref={help} className="museum-dialog museum-help" aria-labelledby="museum-help-title" onClose={() => setHelpOpen(false)}>
      <button className="museum-close" aria-label="Close museum help" onClick={() => help.current?.close()}><X/></button>
      <h2 id="museum-help-title">Explore the museum</h2>
      <p>In the 360° rooms, drag, swipe or use the arrow keys to look around. Select an artwork hotspot to open its catalogue details. In Free Explore, drag to look around and use WASD, arrow keys or Walk forward to move.</p>
      <p>Select a painting to inspect it. Gallery View works without 3D. Press Escape to close this panel or leave fullscreen.</p>
      {is3D && <label>Rendering quality <select value={quality} onChange={event => setQuality(event.target.value as MuseumQuality)}>{museumQualities.map(option => <option key={option}>{option}</option>)}</select></label>}
    </dialog>

    <dialog ref={detail} className="museum-dialog museum-artwork" aria-labelledby="museum-art-title" onClose={() => setDetailsOpen(false)}>
      <button className="museum-close" aria-label="Close artwork details" onClick={() => detail.current?.close()}><X/></button>
      {current && <>
        <BotanicalLeafDecoration className="museum-leaf"/>
        {review === 2 ? (detailsOpen && <ArtworkInspection key={current.id} id={current.id} image={current.image} title={current.title}/>) : <>
        <div className={closeup ? 'museum-closeup museum-closeup-active' : 'museum-closeup'} tabIndex={closeup ? 0 : undefined} aria-label={closeup ? 'Scrollable artwork close-up' : undefined}>
          <Image className="museum-detail-image" src={current.image} alt={current.title} width={1400} height={1400} sizes={closeup ? '780px' : '(max-width: 700px) 85vw, 340px'}/>
        </div>
        <button aria-pressed={closeup} onClick={() => setCloseup(value => !value)}>{closeup ? 'Fit artwork' : 'View close-up'}</button>
        </>}
        <button onClick={shareArtwork}>Copy artwork link</button>
        {shareStatus && <p className="museum-share-status" role="status">{shareStatus}</p>}
        <h2 id="museum-art-title">{current.title}</h2>
        <dl><dt>Artist</dt><dd>{current.artist}</dd>{current.medium && <><dt>Medium</dt><dd>{current.medium}</dd></>}{current.dimensions && <><dt>Dimensions</dt><dd>{current.dimensions}</dd></>}
          {current.purchasable && <><dt>Price</dt><dd>{priceLabel(current.price)}</dd><dt>Status</dt><dd>{availability(current)}</dd></>}</dl>
        {current.description && <section className="museum-studio-note"><h3>From the studio</h3><p>{current.description}</p></section>}<MuseumActions art={current}/>
      </>}
    </dialog>
  </section>;
}

function availability(art: GalleryArtwork) {
  if (!art.purchasable) return 'Studio archive';
  if (!art.available) return 'Sold out';
  if (art.price <= 0) return 'Price on request';
  return art.personalized ? 'Made to order' : 'Available';
}
function MuseumActions({ art }: { art: GalleryArtwork }) {
  return <div className="museum-art-actions">
    {art.slug && <Link className="museum-primary" href={`/shop/${art.slug}`}>{art.personalized ? 'View design' : 'View artwork'} <ArrowRight size={16}/></Link>}
    {art.purchasable && <WishlistButton id={art.id} compact/>}
    {(!art.purchasable || !art.available) && !art.personalized && <Link href="/custom-art">Request similar artwork</Link>}
    {art.slug && art.purchasable && art.available && art.price > 0 && !art.personalized &&
      <AddToCartButton className="museum-primary" item={{ id: art.id, slug: art.slug, title: art.title, price: art.price, image_url: art.image }}/>}
  </div>;
}


