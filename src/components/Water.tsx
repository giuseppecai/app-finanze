import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { reducedMotion } from './motion';

/** colonne d'acqua: ognuna è una molla legata alle vicine */
const COLS = 60;
const clamp = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

type Sim = { level: number; target: number; h: Float32Array; v: Float32Array };

type Props = {
  /** quanto è piena, da 0 a 1 */
  level: number;
  className?: string;
  label?: string;
  children: ReactNode;
};

/**
 * Card viola con l'acqua (design/redesign-viva/riferimento/Acqua.jsx). Il livello è un dato; l'acqua si muove
 * col dito. Fuori schermo si ferma (batteria); con "Riduci movimento" è un disegno fermo.
 */
export function Water({ level, className = '', label, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Sim | null>(null);
  sim.current ??= { level: clamp(level), target: clamp(level), h: new Float32Array(COLS), v: new Float32Array(COLS) };
  const redraw = useRef<(() => void) | null>(null);

  // Livello nuovo: uno spruzzo e l'acqua scende o sale piano.
  useEffect(() => {
    const s = sim.current!;
    const next = clamp(level);
    if (Math.abs(next - s.target) < 0.001) return;
    const kick = next > s.target ? -9 : 9;
    s.target = next;
    if (reducedMotion()) redraw.current?.();
    else for (let k = 26; k < 34; k++) s.v[k]! += kick;
  }, [level]);

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext('2d');
    if (!el || !c) return;
    const s = sim.current!;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let visible = true;

    const measure = () => { el.width = el.offsetWidth * 2; el.height = el.offsetHeight * 2; };
    const draw = (time: number) => {
      const { h, v } = s;
      const W = el.width, H = el.height, sec = time / 1000;
      if (motion.matches) { s.level = s.target; h.fill(0); v.fill(0); }
      else {
        s.level += (s.target - s.level) * 0.05;
        for (let i = 0; i < COLS; i++) {
          const left = h[Math.max(0, i - 1)]!, right = h[Math.min(COLS - 1, i + 1)]!, y = h[i]!;
          v[i] = (v[i]! + (left + right - 2 * y) * 0.22 - y * 0.012) * 0.975;
        }
        for (let i = 0; i < COLS; i++) h[i]! += v[i]!;
      }
      const top = H - 24 - s.level * (H - 90);
      c.clearRect(0, 0, W, H);
      const wave = (dy: number, amp: number, speed: number, fill: string | CanvasGradient) => {
        c.beginPath();
        c.moveTo(0, H);
        for (let i = 0; i < COLS; i++) {
          const x = (i / (COLS - 1)) * W;
          c.lineTo(x, top + dy + Math.sin(x / 95 + sec * speed) * amp + Math.sin(x / 47 - sec * speed * 0.7) * amp * 0.4 + h[i]!);
        }
        c.lineTo(W, H);
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      };
      wave(-18, 12, 0.9, 'rgba(164,128,255,.22)'); // tenue: il testo bianco ci passa sopra
      const g = c.createLinearGradient(0, top, 0, H);
      g.addColorStop(0, '#7B4DFF'); // --acqua-alta
      g.addColorStop(1, '#4A22C4'); // --acqua-bassa
      wave(0, 9, -1.2, g);
      c.fillStyle = 'rgba(255,255,255,.28)';
      for (let k = 0; k < 12; k++) {
        const y = H - ((sec * (14 + k * 3) + k * 71) % Math.max(H - top, 1));
        if (y <= top + 24) continue;
        c.beginPath();
        c.arc(((k * 137) % W) + Math.sin(sec + k) * 8, y, 3 + (k % 4) * 2, 0, 7);
        c.fill();
      }
    };
    const loop = (t: number) => { draw(t); frame = requestAnimationFrame(loop); };
    const update = () => {
      cancelAnimationFrame(frame);
      if (motion.matches) draw(0);
      else if (visible && !document.hidden) frame = requestAnimationFrame(loop);
    };
    redraw.current = () => draw(0);
    measure();
    draw(0);
    update();
    const seen = new IntersectionObserver((entries) => { visible = entries[entries.length - 1]!.isIntersecting; update(); });
    const resized = new ResizeObserver(() => { measure(); draw(motion.matches ? 0 : performance.now()); });
    seen.observe(el);
    resized.observe(el);
    motion.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      resized.disconnect();
      motion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      redraw.current = null;
    };
  }, []);

  const touch = (force: number) => (e: PointerEvent) => {
    const el = canvas.current;
    if (!el || reducedMotion()) return;
    const r = el.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (COLS - 1));
    const { v } = sim.current!;
    for (let k = -3; k <= 3; k++) if (i + k >= 0 && i + k < COLS) v[i + k]! += force * (1 - Math.abs(k) / 4);
  };

  return (
    <section className={`water card--viola ${className}`.trim()} aria-label={label} onPointerDown={touch(12)} onPointerMove={touch(1.6)}>
      <canvas ref={canvas} className="water__canvas" aria-hidden="true" />
      <div className="water__content">{children}</div>
    </section>
  );
}
