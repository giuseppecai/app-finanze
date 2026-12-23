import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import { it } from '../i18n/it';
import { IconBack, IconClose } from './icons';

/** Chiude una schermata a tutto schermo: indietro, o alla Home se è stata aperta direttamente. */
export function useCloseScreen(): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (location.key === 'default') navigate(routes.home, { replace: true });
    else navigate(-1);
  };
}

type Props = {
  center?: ReactNode;
  right?: ReactNode;
  /** X al posto della freccia: schermate che si annullano (Nuovo) */
  cross?: boolean;
};

/** Barra in alto delle schermate a tutto schermo: indietro a sinistra, contenuto al centro e a destra. */
export function TopBar({ center, right, cross = false }: Props) {
  const close = useCloseScreen();
  return (
    <div className="topbar">
      <button type="button" className="icon-button" onClick={close} aria-label={cross ? it.nav.close : it.nav.back}>
        {cross ? <IconClose /> : <IconBack />}
      </button>
      <div className="topbar__center">{center}</div>
      {right ? <div className="topbar__right">{right}</div> : null}
    </div>
  );
}
