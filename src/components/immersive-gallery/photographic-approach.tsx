import { useEffect, useRef } from 'react';

export default function PhotographicApproach({ guided, ready, reduced, paused, onEnter }: {
  guided: boolean; ready: boolean; reduced: boolean; paused: boolean; onEnter: () => void;
}) {
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => { region.current?.focus({ preventScroll: true }); }, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef(new Set<string>());
  const stick = useRef({ x: 0, y: 0 });
  const approach = useRef(guided);
  const controls = useRef({ ready, reduced, paused, onEnter });
  useEffect(() => { controls.current = { ready, reduced, paused, onEnter }; }, [ready, reduced, paused, onEnter]);
  useEffect(() => {
    if (guided) approach.current = true;
  }, [guided]);
  useEffect(() => {
    const surface = canvas.current;
    const ctx = surface?.getContext('2d', { alpha: false });
    if (!surface || !ctx) return;
    const photo = new window.Image();
    photo.src = '/museum/photographic-entrance.webp';
    let raf = 0, then = 0, progress = 0, velocity = 0, lateral = 0;
    let previousFrame = "";
    const clear = () => keys.current.clear();
    const frame = (now: number) => {
      const dt = Math.min((now - (then || now)) / 1000, .05);
      then = now;
      const state = controls.current;
      if (!state.paused && !document.hidden) {
        const back = keys.current.has('back') || stick.current.y < -.15;
        if (back) approach.current = false;
        const speed = back ? -.34 : approach.current || keys.current.has('forward') ? .34 : .34 * Math.max(0, stick.current.y);
        velocity += (speed - velocity) * (1 - Math.exp(-7 * dt));
        progress = Math.max(0, Math.min(state.ready ? 1 : .88, progress + velocity * dt));
        const strafe = Number(keys.current.has('right')) - Number(keys.current.has('left')) + stick.current.x;
        lateral += (Math.max(-1, Math.min(1, strafe)) * .011 - lateral) * (1 - Math.exp(-4 * dt));
        if (progress >= 1 || (state.reduced && approach.current && state.ready)) {
          state.onEnter();
          return;
        }
      }
      if (photo.naturalWidth && !document.hidden) {
        const density = Math.min(devicePixelRatio || 1, surface.clientWidth < 650 ? 1 : 1.5);
        const width = Math.round(surface.clientWidth * density), height = Math.round(surface.clientHeight * density);
        const view = [width, height, progress.toFixed(4), lateral.toFixed(4)].join(":");
        if (width && height && view !== previousFrame) {
          previousFrame = view;
          if (surface.width !== width || surface.height !== height) { surface.width = width; surface.height = height; }
          const base = Math.min(width / photo.width, height / photo.height);
          const scale = base / (1 - progress * .48);
          const horizon = photo.height * .552;
          const left = (width - photo.width * scale) / 2 + (state.reduced ? 0 : lateral * width * progress);
          const top = height / 2 - photo.height * base / 2 + horizon * (base - scale);
          ctx.fillStyle = '#17221b';
          ctx.fillRect(0, 0, width, height);
          // Architecture, glazing, and the upper canopy share one rigid image plane.
          ctx.drawImage(photo, left, top, photo.width * scale, photo.height * scale);
          // Reproject only the ground below the door sill. The boundary shares
          // the facade transform so door and hedge edges above it stay intact.
          const sill = Math.ceil(photo.height * .834);
          const groundY = (y: number) => {
            const depth = (y - sill) / (photo.height - sill);
            return top + sill * scale + (y - sill) * scale / (1 - .18 * progress * depth);
          };
          for (let y = sill; y < photo.height; y += 2) {
            const end = Math.min(y + 2, photo.height);
            const startY = groundY(y);
            ctx.drawImage(photo, 0, y, photo.width, end - y, left, startY,
              photo.width * scale, groundY(end) - startY + .75);
          }
          surface.style.opacity = String(1 - Math.max(0, (progress - .88) / .12));
        }
      }
      raf = requestAnimationFrame(frame);
    };
    window.addEventListener('blur', clear);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('blur', clear); };
  }, []);
  const direction = (key: string) => ({
    ArrowUp: 'forward', w: 'forward', ArrowDown: 'back', s: 'back',
    ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  })[key];
  return <div ref={region} className="museum-photo-approach" tabIndex={0}
    aria-label="Museum exterior. Use arrow keys or the walking controls."
    onPointerDown={event => event.stopPropagation()}
    onKeyDown={event => {
      const key = direction(event.key);
      if (key) { event.preventDefault(); keys.current.add(key); }
    }}
    onKeyUp={event => { const key = direction(event.key); if (key) keys.current.delete(key); }}
    onBlur={() => keys.current.clear()}>
    <canvas ref={canvas} aria-hidden="true"/>
    <button className="museum-photo-door" onClick={() => { approach.current = true; }}>Enter museum</button>
    <div className="museum-photo-stick" aria-hidden="true"
      onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={event => {
        const element = event.currentTarget;
        if (!element.hasPointerCapture(event.pointerId)) return;
        const bounds = element.getBoundingClientRect();
        const x = (event.clientX - bounds.left - bounds.width / 2) / 21;
        const y = (event.clientY - bounds.top - bounds.height / 2) / 21;
        const radius = Math.max(1, Math.hypot(x, y));
        stick.current = { x: x / radius, y: -y / radius };
        element.style.setProperty('--stick-x', 21 * x / radius + 'px');
        element.style.setProperty('--stick-y', 21 * y / radius + 'px');
      }}
      onLostPointerCapture={event => {
        stick.current = { x: 0, y: 0 };
        event.currentTarget.style.removeProperty('--stick-x');
        event.currentTarget.style.removeProperty('--stick-y');
      }}><span/></div>
    <div className="museum-photo-controls">
      {[['left', '←'], ['forward', '↑'], ['back', '↓'], ['right', '→']].map(([key, label]) =>
        <button key={key} aria-label={'Walk ' + key}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); keys.current.add(key); }}
          onLostPointerCapture={() => keys.current.delete(key)}
          onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') keys.current.add(key); }}
          onKeyUp={() => keys.current.delete(key)}>{label}</button>)}
    </div>
  </div>;
}

