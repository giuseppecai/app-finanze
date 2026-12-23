import type { Ref } from 'react';
import { NavLink } from 'react-router-dom';
import { routes } from '../app/routes';
import { it } from '../i18n/it';
import { IconChart, IconHouse, IconList, IconPlus, IconSettings } from './icons';

/** Barra in basso: quattro simboli e il ＋ al centro (i nomi restano per VoiceOver). */
export function TabBar({ ref }: { ref?: Ref<HTMLElement> }) {
  return (
    <nav ref={ref} className="tabbar" aria-label={it.nav.main}>
      <NavLink to={routes.home} end className="tabbar__item" aria-label={it.tabs.home}>
        <IconHouse />
      </NavLink>
      <NavLink to={routes.movements} className="tabbar__item" aria-label={it.tabs.movements}>
        <IconList />
      </NavLink>
      <NavLink to={routes.entry} className="tabbar__add" aria-label={it.tabs.add}>
        <IconPlus />
      </NavLink>
      <NavLink to={routes.history} className="tabbar__item" aria-label={it.tabs.history}>
        <IconChart />
      </NavLink>
      <NavLink to={routes.settings} className="tabbar__item" aria-label={it.tabs.settings}>
        <IconSettings />
      </NavLink>
    </nav>
  );
}
