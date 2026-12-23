import type { PointerEvent, ReactNode } from 'react';

type Props = {
  width: number;
  height: number;
  /** quanti giorni copre la larghezza del grafico */
  days: number;
  /** ultimo giorno che si può toccare (indice) */
  last: number;
  at: number;
  /** posizione orizzontale del punto, nelle unità del disegno */
  px: number;
  /** testo dell'etichetta sopra il punto */
  tip: string;
  label: string;
  onPick: (index: number) => void;
  /** il disegno (dentro l'svg) */
  children: ReactNode;
};

/** Grafico scuro da trascinare: il dito scorre i giorni, l'etichetta segue. Da tastiera è uno slider. */
export function ScrubChart({ width, height, days, last, at, px, tip, label, onPick, children }: Props) {
  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    onPick(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * days) - 1)));
  };
  const pct = (px / width) * 100;
  return (
    <div className="scrub" onPointerDown={scrub} onPointerMove={scrub}>
      <span className="scrub__tip" style={{ left: `${pct}%`, transform: `translateX(-${pct}%)` }} aria-hidden="true">{tip}</span>
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">{children}</svg>
      {/* da tastiera e con VoiceOver; col dito si trascina il grafico */}
      <input type="range" min={0} max={last} step={1} value={at} onChange={(e) => onPick(Number(e.target.value))} aria-label={label} aria-valuetext={tip} />
    </div>
  );
}
