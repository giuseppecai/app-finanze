import { useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { DemoBadge } from './DemoBadge';
import { useLeaveGhost } from './motion';
import { TabBar } from './TabBar';

/** Schermate principali: contenuto + tab bar in basso. */
export function AppLayout() {
  const main = useRef<HTMLElement>(null);
  const tabs = useRef<HTMLElement>(null);
  // Aprendo una schermata a tutto schermo, le schede restano ferme sotto mentre quella sale.
  useLeaveGhost('under', [main, tabs]);
  return (
    <>
      <main ref={main} className="screen screen--tabbed">
        <DemoBadge />
        <Outlet />
      </main>
      <TabBar ref={tabs} />
    </>
  );
}
