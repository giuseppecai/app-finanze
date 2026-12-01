import { useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { DemoBadge } from './DemoBadge';
import { useEnterFromTabs, useLeaveGhost } from './motion';

/**
 * Schermate a tutto schermo (inserimento, chiusura, inizio, prestiti, abbonamenti). Ognuna ha la sua TopBar.
 * Entrando salgono dal basso (CSS); uscendo una copia scende sopra la schermata che torna.
 */
export function FullScreenLayout() {
  const ref = useRef<HTMLElement>(null);
  useLeaveGhost('exit', [ref]);
  useEnterFromTabs(ref);
  return (
    <main ref={ref} className="screen screen--full">
      <DemoBadge />
      <Outlet />
    </main>
  );
}
