'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

const rooms = [
  { name: 'Glass Atrium', x: 0, y: 0, width: 766, height: 509 },
  { name: 'Heritage Hall', x: 773, y: 0, width: 763, height: 509 },
  { name: 'Art Studio', x: 0, y: 516, width: 766, height: 508 },
  { name: 'Memory Room', x: 773, y: 516, width: 763, height: 508 },
];
const duration = 8500;

export default function ReferenceTour({ reduced, onWalk, onFullscreen }: {
  reduced: boolean;
  onWalk: () => void;
  onFullscreen: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [run, startRun] = useState(0);
  const remaining = useRef(duration);
  const generation = useRef(0);
  const room = rooms[index];
  const playing = !reduced && !paused;
  const section = useRef<HTMLElement>(null);
  useEffect(() => { section.current?.scrollIntoView({ block: 'start' }); }, []);

  useEffect(() => {
    if (!playing || index === rooms.length - 1) return;
    const currentRun = generation.current;
    const start = performance.now();
    const timer = window.setTimeout(() => {
      generation.current++;
      remaining.current = duration;
      setIndex(value => value + 1);
    }, remaining.current);
    return () => {
      window.clearTimeout(timer);
      if (currentRun === generation.current) remaining.current = Math.max(0, remaining.current - (performance.now() - start));
    };
  }, [index, playing, run]);

  function go(next: number) {
    generation.current++;
    setIndex(Math.max(0, Math.min(rooms.length - 1, next)));
    startRun(value => value + 1);
    remaining.current = duration;
  }

  return <section ref={section} className="museum-reference-tour" aria-label="Reference image tour"
    tabIndex={0} onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        go(index + (event.key === 'ArrowRight' ? 1 : -1));
      }
      if (event.code === 'Space' && !reduced) { event.preventDefault(); setPaused(value => !value); }
    }}>
    <div className="museum-reference-frame" style={{ aspectRatio: room.width + '/' + room.height }}>
      <div key={index + ':' + run} className="museum-reference-room" data-playing={playing}>
        <Image unoptimized priority src="/museum/exhibition-review-v2/four-rooms-reference.png"
          width={1536} height={1024} alt={room.name + ' architectural reference'}
          style={{ width: 153600 / room.width + '%', height: 102400 / room.height + '%',
            left: -100 * room.x / room.width + '%', top: -100 * room.y / room.height + '%' }}/>
      </div>
    </div>
    <div className="museum-reference-bar">
      <h2 aria-live="polite">{room.name}</h2>
      <div className="museum-modes">
        <button disabled={index === 0} onClick={() => go(index - 1)}>Previous room</button>
        <button disabled={index === rooms.length - 1} onClick={() => go(index + 1)}>Next room</button>
        {!reduced && <button onClick={() => setPaused(value => !value)}>{paused ? 'Resume' : 'Pause'}</button>}
        <button onClick={() => { setPaused(false); go(0); }}>Replay</button>
        <button onClick={onFullscreen}>Fullscreen tour</button>
        <button className="museum-primary" onClick={onWalk}>Interactive 3D Auto Walk</button>
      </div>
    </div>
  </section>;
}
