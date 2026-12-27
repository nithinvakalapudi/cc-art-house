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

const MuseumCanvas = dynamic(() => import('./museum-canvas'), { ssr: false });
export type Exhibition = 'Heritage Hall' | 'Art Studio' | 'Memory Room';
export type GalleryArtwork = {
  id: string; slug?: string; title: string; artist: string; description: string; medium: string;
  dimensions: string; price: number; available: boolean; image: string; purchasable: boolean;
  exhibition?: Exhibition; personalized?: boolean;
};
type Mode = 'entrance' | 'tour' | 'free' | 'collection';
const exhibitions: Exhibition[] = ['Heritage Hall', 'Art Studio', 'Memory Room'];

export default function ImmersiveGallery({ artworks, autoAdvanceMs }: { artworks: GalleryArtwork[]; autoAdvanceMs: number }) {
  const [mode, setMode] = useState<Mode>('entrance');
  const [closeup, setCloseup] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [arrived, setArrived] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [index, setIndex] = useState(0);
  const [room, setRoom] = useState<Exhibition>();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [low, setLow] = useState(true);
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
  const is3D = mode === 'tour' || mode === 'free';
  const shownIndex = mode === 'tour' && !detailsOpen ? arrived : index;
  const current = shownIndex === null ? undefined : artworks[shownIndex];
  const navigating = mode === 'tour' && (moving || arrived !== index);
  const roomItems = artworks.map((art, position) => ({ art, position })).filter(item => mode !== 'collection' || !room || item.art.exhibition === room);
  const position = roomItems.findIndex(item => item.position === index);

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === root.current);
    const requested = new URLSearchParams(location.search).get('art');
    const match = artworks.findIndex(art => art.id === requested || art.slug === requested);
    const frame = requestAnimationFrame(() => {
      update();
      setLow(matchMedia('(max-width: 800px)').matches);
      syncFullscreen();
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

  const recover = useCallback(() => {
    setFailed(true);
    setReady(false);
    setMode('collection');
  }, []);
  const markReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (!is3D || ready) return;
    const timeout = window.setTimeout(recover, 14000);
    return () => clearTimeout(timeout);
  }, [is3D, ready, recover]);

  useEffect(() => {
    if (mode !== 'tour' || !ready || navigating || hidden || paused || detailsOpen || helpOpen || reduced || index >= artworks.length - 1) return;
    const timeout = window.setTimeout(() => setIndex(value => value + 1), autoAdvanceMs);
    return () => clearTimeout(timeout);
  }, [mode, ready, navigating, hidden, paused, detailsOpen, helpOpen, reduced, index, artworks.length, autoAdvanceMs]);

  function enter(next: Mode, quality = low) {
    if ((next === 'tour' || next === 'free') && !is3D) {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) { recover(); return; }
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      setReady(false);
      setFailed(false);
    }
    if (next === 'tour' && mode !== 'tour') setArrived(null);
    setLow(quality);
    setRoom(undefined);
    setPaused(false);
    setMode(next);
  }

  useEffect(() => {
    if (mode !== 'free') return;
    const input = walk.current;
    const keys = input.keys;
    const down = (e: KeyboardEvent) => {
      if (detailsOpen || help.current?.open || e.ctrlKey || e.altKey || e.metaKey ||
          e.target instanceof Element && e.target.closest('button, a, input, select, textarea, [contenteditable]')) return;
      const key = e.key.toLowerCase();
      if (!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) return;
      e.preventDefault();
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
  }, [mode, detailsOpen]);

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
  function step(direction: number) {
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

  return <section ref={root} className="museum" data-immersive={is3D} aria-label="CC Art Works Virtual Museum">
    <header className="museum-header">
      <Link className="museum-brand" href="/"><Lotus/> <span>CC Art Works.</span></Link>
      <span className="museum-room">Virtual Museum{mode !== 'entrance' && current?.exhibition && <> / <strong>{current.exhibition}</strong></>}</span>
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
      {current && <div className="museum-feature-wall"><Image src={current.image} alt={current.title} width={850} height={850} sizes="(max-width: 700px) 65vw, 420px" priority/></div>}
      <div className="museum-entrance-actions">
      <div className="museum-modes">
        <button className="museum-primary" disabled={!artworks.length} onClick={() => enter('tour')}><Play size={18}/> Start Guided Tour</button>
        <button disabled={!artworks.length} onClick={() => enter('free')}><Compass size={18}/> Explore Freely</button>
        <button onClick={() => enter('collection')}><Grid2X2 size={18}/> Browse artworks</button>
      </div></div>
    </div>}

    {is3D && <div className="museum-stage" onPointerDown={e => {
      if (mode === 'free' && !detailsOpen) drag.current = { x: e.clientX, y: e.clientY };
    }} onPointerMove={e => {
      if (!drag.current || !e.buttons) return;
      const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        if (Math.hypot(dx, dy) < 5) return;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      walk.current.yaw += dx * .003;
      walk.current.pitch += dy * .003;
      drag.current = { x: e.clientX, y: e.clientY };
    }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <MuseumCanvas cameraReset={cameraReset} artworks={artworks} walk={walk} stop={index} free={mode === 'free' && ready}
        blocked={detailsOpen || helpOpen || hidden || (mode === 'tour' && paused)} onMoving={setMoving} onArrive={setArrived} reducedMotion={reduced} low={low} ready={markReady} fail={recover} select={openDetails}/>
      <div className="museum-stage-toolbar" onPointerDown={event => event.stopPropagation()}>
        <select aria-label="Jump to exhibition" value={current?.exhibition || ''} onChange={event => {
          setExhibition(event.target.value as Exhibition);
          setPaused(false);
          if (mode === 'free') resetCamera(value => value + 1);
        }}>
          {exhibitions.filter(item => artworks.some(art => art.exhibition === item)).map(item => <option key={item} value={item}>{item}</option>)}
        </select>
        <button aria-label={fullscreen ? 'Exit gallery fullscreen' : 'Make gallery fullscreen'} onClick={toggleFullscreen}><Maximize size={18}/></button>
      </div>
      {ready && navigating && <div className="museum-moving" role="status">Moving to artwork…</div>}
      {!ready && <div className="museum-loading"><Lotus/><p role="status">Preparing the 3D gallery…</p><button onClick={() => enter('collection')}>Browse Gallery View</button></div>}

      {ready && mode === 'free' && <button className="museum-move" aria-label="Hold to walk forward" onPointerDown={e => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        walk.current.z = -1;
      }} onLostPointerCapture={() => { walk.current.z = 0; }} onKeyDown={e => {
        if (e.key === ' ' || e.key === 'Enter') walk.current.z = -1;
      }} onKeyUp={() => { walk.current.z = 0; }} onBlur={() => { walk.current.z = 0; }}>Walk forward</button>}
    </div>}

    {mode === 'collection' && <div className="museum-collection">
      <h1>Gallery View</h1>
      {failed && <div className="museum-recovery" role="status"><p>The 3D room couldn’t open. You can browse the exhibition here.</p><button onClick={() => enter('tour', true)}>Retry 3D at lower quality</button></div>}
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

    {mode !== 'entrance' && <footer className="museum-controls">
      {is3D && current && <div className="museum-selection">
        <div><div><strong>{current.title}</strong><p>Artwork {(shownIndex ?? 0) + 1} of {artworks.length}</p></div>{current.purchasable && <WishlistButton id={current.id} compact/>}</div>
        <button className="museum-primary museum-info" disabled={navigating} onClick={() => openDetails(shownIndex ?? index)}>View Artwork Details</button>
      </div>}
      <div className="museum-modes">
        <button aria-pressed={mode === 'tour'} onClick={() => enter('tour')}><Play size={17}/> Guided Tour</button>
        <button aria-pressed={mode === 'free'} onClick={() => enter('free')}><Compass size={17}/> Free Explore</button>
        <button aria-pressed={mode === 'collection'} onClick={() => enter('collection')}><Grid2X2 size={17}/> Gallery View</button>
      </div>
      {mode === 'tour' && !reduced && (navigating || index < artworks.length - 1) && <button onClick={() => setPaused(value => !value)}>{paused ? 'Resume' : 'Pause'}</button>}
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
      <p>Use Previous and Next to move between artworks. In Free Explore, drag to look around and use WASD, arrow keys or Walk forward to move.</p>
      <p>Select a painting to inspect it. Gallery View works without 3D. Press Escape to close this panel or leave fullscreen.</p>
      {is3D && <button onClick={() => { help.current?.close(); setLow(value => !value); resetCamera(value => value + 1); }}>{low ? 'Use standard graphics' : 'Use lower graphics quality'}</button>}
    </dialog>

    <dialog ref={detail} className="museum-dialog museum-artwork" aria-labelledby="museum-art-title" onClose={() => setDetailsOpen(false)}>
      <button className="museum-close" aria-label="Close artwork details" onClick={() => detail.current?.close()}><X/></button>
      {current && <>
        <BotanicalLeafDecoration className="museum-leaf"/>
        <div className={closeup ? 'museum-closeup museum-closeup-active' : 'museum-closeup'} tabIndex={closeup ? 0 : undefined} aria-label={closeup ? 'Scrollable artwork close-up' : undefined}>
          <Image className="museum-detail-image" src={current.image} alt={current.title} width={1400} height={1400} sizes={closeup ? '780px' : '(max-width: 700px) 85vw, 340px'}/>
        </div>
        <button aria-pressed={closeup} onClick={() => setCloseup(value => !value)}>{closeup ? 'Fit artwork' : 'View close-up'}</button>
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
