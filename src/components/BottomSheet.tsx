import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { it } from '../i18n/it';
import { IconClose } from './icons';
import { reducedMotion } from './motion';
import { dragOffset, shouldDismiss } from './motionMath';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  /** elemento a sinistra del titolo (es. il simbolo modificabile della busta) */
  lead?: ReactNode;
  /** pannello alto quasi tutto lo schermo, con il contenuto che scorre (selettore dei simboli) */
  tall?: boolean;
  children: ReactNode;
};

/** Tetto di sicurezza se l'animazione di chiusura non manda `animationend` (ms). */
const CLOSE_FALLBACK_MS = 320;

type Drag = { id: number; startY: number; lastY: number; lastT: number; velocity: number; dy: number };

/**
 * Pannello dal basso su `<dialog>` modale: il browser gestisce focus e velo.
 * Sale aprendosi e scende chiudendosi (X, tocco sul velo, Esc, o trascinandolo giù dalla maniglia/titolo).
 * Mentre scende mostra ancora il contenuto che aveva da aperto. Mentre è aperto la pagina sotto non scorre.
 */
export function BottomSheet({ open, onClose, title, subtitle, lead, tall = false, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // un pannello può aprirne un altro: ogni titolo ha il suo id
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  // Contenuto dell'ultimo momento da aperto: chi usa il pannello spesso smette di renderizzarlo appena chiude.
  const last = useRef({ title, subtitle, lead, children });
  if (open) last.current = { title, subtitle, lead, children };
  const shown = open ? { title, subtitle, lead, children } : last.current;
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      setClosing(false);
      dialog.style.removeProperty('--sheet-from');
      dialog.style.transform = '';
      if (!dialog.open) {
        dialog.showModal();
        document.documentElement.classList.add('sheet-open');
      }
      return;
    }
    if (!dialog.open) return;
    if (reducedMotion()) {
      dialog.close();
      return;
    }
    // Scende, poi si chiude davvero.
    setClosing(true);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setClosing(false);
      dialog.style.removeProperty('--sheet-from');
      dialog.style.transform = '';
      if (dialog.open) dialog.close();
    };
    const onEnd = (e: AnimationEvent) => { if (e.target === dialog) finish(); };
    dialog.addEventListener('animationend', onEnd);
    const safety = window.setTimeout(finish, CLOSE_FALLBACK_MS);
    return () => {
      dialog.removeEventListener('animationend', onEnd);
      window.clearTimeout(safety);
    };
  }, [open]);

  // Smontato da aperto (es. si cambia schermata): niente pagina bloccata.
  useEffect(() => () => {
    if (!document.querySelector('dialog.sheet[open]')) document.documentElement.classList.remove('sheet-open');
  }, []);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (!open || closing) return;
    // non quando si tocca un pulsante o un campo dentro l'intestazione
    if ((e.target as Element).closest('button, a, input, textarea, select, [role="button"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, velocity: 0, dy: 0 };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const dialog = ref.current;
    if (!d || !dialog || e.pointerId !== d.id) return;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.velocity = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    d.dy = e.clientY - d.startY;
    dialog.classList.add('is-dragging');
    dialog.style.transform = `translateY(${dragOffset(d.dy)}px)`;
  }

  function onPointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const dialog = ref.current;
    if (!d || !dialog || e.pointerId !== d.id) return;
    drag.current = null;
    dialog.classList.remove('is-dragging');
    if (e.type === 'pointerup' && shouldDismiss(d.dy, dialog.offsetHeight, d.velocity)) {
      // la chiusura riparte da dove l'ha lasciato il dito
      dialog.style.setProperty('--sheet-from', `${Math.max(0, d.dy)}px`);
      dialog.style.transform = '';
      onClose();
    } else {
      dialog.style.transform = ''; // torna su con la transizione di .sheet
    }
  }

  const className = ['sheet', tall ? 'sheet--tall' : '', closing ? 'is-closing' : ''].filter(Boolean).join(' ');

  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Esc: invece di sparire di colpo, scende come con la X
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        // In React l'evento "close" di un pannello dentro un altro risale anche al pannello esterno:
        // chiude solo quello che si è chiuso davvero.
        if (e.target !== e.currentTarget) return;
        if (!document.querySelector('dialog.sheet[open]')) document.documentElement.classList.remove('sheet-open');
        if (open) onClose();
      }}
      onClick={(e) => {
        // Il clic sul velo arriva al <dialog> stesso, non al suo contenuto.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet__body">
        <div
          className="sheet__grab"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div className={shown.lead ? 'sheet__head sheet__head--lead' : 'sheet__head'}>
            {shown.lead}
            <div className="sheet__titles">
              <h2 id={titleId} className="sheet__title">{shown.title}</h2>
              {shown.subtitle ? <p className="sheet__subtitle">{shown.subtitle}</p> : null}
            </div>
            <button type="button" className="icon-button" aria-label={it.nav.close} onClick={onClose}>
              <IconClose />
            </button>
          </div>
        </div>
        {shown.children}
      </div>
    </dialog>
  );
}
