import { useCallback, useEffect, useState } from 'react';
import { it } from '../i18n/it';

type Props = {
  text: string;
  /** assente = solo avviso, senza Annulla */
  onUndo?: () => void;
  /** al posto di "Annulla" (es. "Annulla e correggi") */
  undoLabel?: string;
  onDismiss: () => void;
  /** millisecondi prima di sparire da solo */
  duration?: number;
};

/** Avviso in basso, scuro, con "Annulla" (resta 6 secondi o fino alla prossima azione). */
export function Toast({ text, onUndo, undoLabel = it.loans.undo, onDismiss, duration = 6000 }: Props) {
  useEffect(() => {
    const t = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(t);
  }, [text, duration, onDismiss]);

  return (
    <div className="toast" role="status">
      <span className="toast__text">{text}</span>
      {onUndo ? <button type="button" className="toast__action" onClick={onUndo}>{undoLabel}</button> : null}
    </div>
  );
}

/*
 * Avviso dopo un salvataggio che chiude la schermata (Inserimento → schermata di prima).
 * La schermata che salva si chiude subito, quindi l'avviso vive in ToastHost (montato una volta
 * in App). Non è stato dell'app: è solo l'ultimo avviso, con l'azione per annullare.
 */
type Announcement = { id: number; text: string; undo?: () => Promise<void>; undoLabel?: string };
let listener: ((a: Announcement | null) => void) | null = null;
let counter = 0;

/** Mostra "Salvati € 12,40 in Vita · Annulla". Un avviso alla volta: il nuovo sostituisce il vecchio. */
export function announce(text: string, undo?: () => Promise<void>, undoLabel?: string): void {
  listener?.({ id: ++counter, text, undo, undoLabel });
}

export function ToastHost() {
  const [current, setCurrent] = useState<Announcement | null>(null);
  useEffect(() => {
    listener = setCurrent;
    return () => { listener = null; };
  }, []);
  const dismiss = useCallback(() => setCurrent(null), []);
  if (!current) return null;
  return (
    <Toast
      key={current.id}
      text={current.text}
      undoLabel={current.undoLabel}
      onDismiss={dismiss}
      onUndo={current.undo && (() => {
        const undo = current.undo;
        setCurrent(null);
        void undo?.().catch((e: unknown) => console.error(e));
      })}
    />
  );
}
