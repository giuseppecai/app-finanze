// Card con l'acqua: il livello e' un dato, da 0 a 1. Riferimento funzionante, adattalo alle convenzioni del progetto.
// Uso: <Acqua livello={restano / budget} altezza={300}><p>...</p></Acqua>
import { useEffect, useRef } from 'react';

const N = 60;

export function Acqua({ livello, altezza = 300, children, className }) {
  const tela = useRef(null);
  const s = useRef(null);
  if (!s.current) s.current = { liv: limita(livello), meta: limita(livello), h: new Float32Array(N), v: new Float32Array(N), fermo: false, disegna: null };

  // Nuovo livello: spruzzo e discesa (o salita) morbida
  useEffect(() => {
    const st = s.current, l = limita(livello);
    if (Math.abs(l - st.meta) < 0.001) return;
    const su = l > st.meta;
    st.meta = l;
    if (st.fermo) st.disegna?.(0);
    else for (let k = 26; k < 34; k++) st.v[k] += su ? -9 : 9;
  }, [livello]);

  useEffect(() => {
    const cv = tela.current, c = cv.getContext('2d'), st = s.current;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0, visibile = true;

    const misura = () => { cv.width = cv.offsetWidth * 2; cv.height = cv.offsetHeight * 2; };
    const disegna = (t) => {
      const { h, v } = st, W = cv.width, H = cv.height, sec = t / 1000;
      if (st.fermo) { st.liv = st.meta; h.fill(0); v.fill(0); }
      else {
        st.liv += (st.meta - st.liv) * 0.05;
        for (let i = 0; i < N; i++) {
          const a = h[Math.max(0, i - 1)], b = h[Math.min(N - 1, i + 1)];
          v[i] = (v[i] + (a + b - 2 * h[i]) * 0.22 - h[i] * 0.012) * 0.975;
        }
        for (let i = 0; i < N; i++) h[i] += v[i];
      }
      const base = H - 24 - st.liv * (H - 90);
      c.clearRect(0, 0, W, H);
      const onda = (dy, amp, vel, colore) => {
        c.beginPath(); c.moveTo(0, H);
        for (let i = 0; i < N; i++) {
          const x = (i / (N - 1)) * W;
          c.lineTo(x, base + dy + Math.sin(x / 95 + sec * vel) * amp + Math.sin(x / 47 - sec * vel * 0.7) * amp * 0.4 + h[i]);
        }
        c.lineTo(W, H); c.closePath(); c.fillStyle = colore; c.fill();
      };
      onda(-18, 12, 0.9, 'rgba(164,128,255,.22)'); // tenue: il testo bianco ci passa sopra
      const g = c.createLinearGradient(0, base, 0, H);
      g.addColorStop(0, '#7B4DFF'); g.addColorStop(1, '#4A22C4');
      onda(0, 9, -1.2, g);
      c.fillStyle = 'rgba(255,255,255,.28)';
      for (let k = 0; k < 12; k++) {
        const y = H - ((sec * (14 + k * 3) + k * 71) % Math.max(H - base, 1));
        if (y > base + 24) { c.beginPath(); c.arc(((k * 137) % W) + Math.sin(sec + k) * 8, y, 3 + (k % 4) * 2, 0, 7); c.fill(); }
      }
    };
    const giro = (t) => { disegna(t); raf = requestAnimationFrame(giro); };
    const aggiorna = () => {
      cancelAnimationFrame(raf);
      st.fermo = mq.matches;
      if (st.fermo) disegna(0); else if (visibile && !document.hidden) raf = requestAnimationFrame(giro);
    };

    st.disegna = disegna;
    misura(); aggiorna();
    const io = new IntersectionObserver(([e]) => { visibile = e.isIntersecting; aggiorna(); }); // fuori schermo si ferma: batteria
    const ro = new ResizeObserver(() => { misura(); if (st.fermo) disegna(0); });
    io.observe(cv); ro.observe(cv);
    mq.addEventListener('change', aggiorna);
    document.addEventListener('visibilitychange', aggiorna);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mq.removeEventListener('change', aggiorna); document.removeEventListener('visibilitychange', aggiorna); };
  }, []);

  const tocca = (forza) => (e) => {
    if (s.current.fermo) return;
    const r = tela.current.getBoundingClientRect(), i = Math.round(((e.clientX - r.left) / r.width) * (N - 1));
    for (let k = -3; k <= 3; k++) if (i + k >= 0 && i + k < N) s.current.v[i + k] += forza * (1 - Math.abs(k) / 4);
  };

  return (
    <section className={className} onPointerDown={tocca(12)} onPointerMove={tocca(1.6)}
      style={{ position: 'relative', height: altezza, overflow: 'hidden', borderRadius: 'var(--r-hero)', background: 'var(--card-viola)', color: '#fff', boxShadow: 'var(--shadow-viola)' }}>
      <canvas ref={tela} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <div style={{ position: 'relative', height: '100%', boxSizing: 'border-box', padding: 20 }}>{children}</div>
    </section>
  );
}

function limita(x) { return Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)); }
