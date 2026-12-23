// Movimento (docs/05-design-system.md): numeri che scorrono, barre che si accorciano, schermate che salgono.
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { tweenCents } from './motionMath';

/** "Riduci movimento" di iOS: niente animazioni, i valori arrivano subito. */
export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/**
 * Ultimo valore mostrato per ogni chiave (es. "hero", "env:<id>"). Vive in memoria: tornando in Home
 * dopo un salvataggio i numeri partono da quello che avevi visto e scorrono fino al nuovo.
 */
const lastShown = new Map<string, number>();

/** Durata dello scorrimento dei numeri (ms). */
export const COUNT_MS = 700;

/** Un importo che scorre dal valore visto l'ultima volta (con la stessa chiave) a `value`. */
export function useCountUp(key: string, value: number, duration = COUNT_MS): number {
  const from = lastShown.get(key);
  const [shown, setShown] = useState(from ?? value);
  useEffect(() => {
    const start = lastShown.get(key) ?? value;
    lastShown.set(key, value);
    if (start === value || reducedMotion()) {
      setShown(value);
      return;
    }
    let frame = 0;
    let current = start;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = (now - t0) / duration;
      current = tweenCents(start, value, t);
      setShown(current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      // interrotto (smontato o valore nuovo): la prossima volta si riparte da dove era arrivato
      lastShown.set(key, current);
    };
  }, [key, value, duration]);
  return shown;
}

/**
 * Un valore (es. la larghezza di una barra) che al primo disegno è quello visto l'ultima volta
 * e subito dopo passa a `value`: la transizione CSS fa il resto.
 */
export function useFromLast(key: string, value: number): number {
  const [shown, setShown] = useState(lastShown.get(key) ?? value);
  useEffect(() => {
    lastShown.set(key, value);
    if (shown === value) return;
    // due frame: il browser deve prima disegnare il valore vecchio, poi vedere il cambio
    let inner = 0;
    const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setShown(value)); });
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value]);
  return shown;
}

// ── Schermate a tutto schermo: salgono entrando, scendono uscendo ─────────────────────────────

type GhostKind = 'under' | 'exit';
type Copy = { node: Element; fixed: boolean };

/**
 * Copia statica (non toccabile) della schermata appena sparita, per il tempo dell'animazione:
 * - `under`: le schede restano ferme sotto la schermata a tutto schermo che sale;
 * - `exit`: la schermata a tutto schermo scende sopra le schede appena tornate.
 */
function showGhost(copies: readonly Copy[], kind: GhostKind, scrollY: number): void {
  const layer = document.createElement('div');
  layer.className = `route-ghost route-ghost--${kind}`;
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  const page = document.createElement('div');
  page.className = 'route-ghost__page';
  page.style.transform = `translateY(${-scrollY}px)`;
  layer.appendChild(page);
  // gli elementi fissi (tab bar) stanno fuori dalla pagina spostata, così restano al loro posto
  for (const c of copies) (c.fixed ? layer : page).appendChild(c.node);
  document.body.appendChild(layer);
  let removed = false;
  const remove = () => {
    if (removed) return;
    removed = true;
    layer.remove();
  };
  if (kind === 'exit') layer.addEventListener('animationend', remove, { once: true });
  // `under` resta finché la schermata nuova è salita; per entrambi un tetto di sicurezza
  window.setTimeout(remove, kind === 'under' ? 260 : 400);
}

/**
 * Nei layout: allo smontaggio lascia una copia che fa da sfondo (`under`) o che esce (`exit`).
 * Parte dallo smontaggio, quindi funziona con qualsiasi navigazione (link, navigate, indietro).
 * `refs` = gli elementi da copiare (la schermata e, per le schede, la tab bar).
 */
export function useLeaveGhost(kind: GhostKind, refs: readonly RefObject<Element | null>[]): void {
  useLayoutEffect(() => {
    return () => {
      if (reducedMotion()) return;
      const nodes = refs.map((r) => r.current).filter((n): n is Element => n !== null && n.isConnected);
      if (nodes.length === 0) return;
      // copia adesso, finché il DOM c'è ancora
      const copies = nodes.map((n) => ({ node: n.cloneNode(true) as Element, fixed: getComputedStyle(n).position === 'fixed' }));
      const scrollY = window.scrollY;
      // la schermata a tutto schermo che si monta in questo stesso passaggio sa che deve salire
      if (kind === 'under') enter.pending = true;
      // mostrala solo se la schermata sparisce davvero (StrictMode in sviluppo smonta e rimonta per prova)
      queueMicrotask(() => {
        enter.pending = false;
        if (nodes.some((n) => n.isConnected)) return;
        showGhost(copies, kind, scrollY);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Segnale dalle schede che si smontano alla schermata a tutto schermo che si monta (stesso commit di React). */
const enter = { pending: false };

/**
 * Nella schermata a tutto schermo: sale dal basso solo se arriva dalle schede (non all'avvio dell'app,
 * né passando da una schermata a tutto schermo all'altra).
 */
export function useEnterFromTabs(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enter.pending) return;
    enter.pending = false;
    el.classList.add('is-entering');
    const done = () => {
      // finita la salita la schermata torna trasparente sul fondo sfumato: via la copia delle schede sotto
      document.querySelectorAll('.route-ghost--under').forEach((g) => g.remove());
      el.classList.remove('is-entering');
    };
    el.addEventListener('animationend', done, { once: true });
    const safety = window.setTimeout(done, 400);
    return () => { window.clearTimeout(safety); el.removeEventListener('animationend', done); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
