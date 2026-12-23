import type { Ref } from 'react';
import { NavLink } from 'react-router-dom';
import { routes } from '../app/routes';
import { it } from '../i18n/it';
import { IconPlus } from './icons';

/** Barra in basso: quattro parole e il ＋ al centro. */
export function TabBar({ ref }: { ref?: Ref<HTMLElement> }) {
  return (
    <nav ref={ref} className="tabbar" aria-label={it.nav.main}>
      <NavLink to={routes.home} end className="tabbar__item">
        {it.tabs.home}
      </NavLink>
      <NavLink to={routes.movements} className="tabbar__item">
        {it.tabs.movements}
      </NavLink>
      <NavLink to={routes.entry} className="tabbar__add" aria-label={it.tabs.add}>
        <IconPlus />
      </NavLink>
      <NavLink to={routes.history} className="tabbar__item">
        {it.tabs.history}
      </NavLink>
      <NavLink to={routes.settings} className="tabbar__item">
        {it.tabs.settings}
      </NavLink>
    </nav>
  );
}
