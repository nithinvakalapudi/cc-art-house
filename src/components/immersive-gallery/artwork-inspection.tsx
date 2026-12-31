import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import notes from './artist-notes.json';

const artistNotes: Record<string, { audio?: string; transcript: string }> = notes;

export default function ArtworkInspection({ id, image, title }: { id: string; image: string; title: string }) {
  const [zoom, setZoom] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  const note = artistNotes[id];
  useEffect(() => { viewport.current?.scrollTo(0, 0); }, [zoom]);

  return <>
    <div ref={viewport} className="museum-inspection-image" tabIndex={0}
      aria-label="Artwork image. Use arrow keys or swipe to pan when zoomed.">
      <Image unoptimized src={image} alt={title} width={1400} height={1400}
        style={{ width: zoom * 100 + '%', maxWidth: 'none', height: 'auto' }}/>
    </div>
    <div className="museum-inspection-tools" role="group" aria-label="Artwork magnification">
      <button onClick={() => setZoom(Math.min(3, zoom + .5))} disabled={zoom >= 3}>{zoom === 1 ? 'View close-up' : 'Zoom in'}</button>
      {zoom > 1 && <>
        <button onClick={() => setZoom(Math.max(1, zoom - .5))}>Zoom out</button>
        <button onClick={() => setZoom(1)}>Fit artwork</button>
      </>}
      <output aria-live="polite">{zoom * 100}%</output>
    </div>
    {note && <details>
      <summary>Artist’s Notes</summary>
      {note.audio && <audio controls preload="none" src={note.audio} aria-label="Artist’s Notes recording"/>}
      <p>{note.transcript}</p>
    </details>}
  </>;
}
