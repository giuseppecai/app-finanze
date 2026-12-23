import type { ReactNode } from 'react';
import { TopBar } from './TopBar';

type Props = {
  /** la risposta della schermata ("Puoi spendere € 21 al giorno.") */
  title: string;
  /** seconda frase, in corsivo viola ("Piano con la spesa.") */
  accent?: string;
  /** testo grigio in alto a sinistra (es. "27 ott – 26 nov") */
  muted?: ReactNode;
  /** pillola bianca in alto a destra (icona facoltativa + testo) */
  chip?: { icon?: ReactNode; text: string } | null;
  /** al posto della pillola: un comando (es. il selettore del periodo, "+ Aggiungi") */
  extra?: ReactNode;
  /** schermata a tutto schermo: la riga in alto ha la freccia per tornare indietro */
  full?: boolean;
};

/** Intestazione di tutte le schermate: riga in alto (testo o freccia, pillola) e titolo che risponde. */
export function PageHeader({ title, accent, chip, muted, extra, full = false }: Props) {
  const pill = chip ? <span className="pay-chip">{chip.icon}{chip.text}</span> : null;
  // A tutto schermo a sinistra c'è la freccia: quello che non sta in alto scende sotto il titolo.
  const below = full && (muted || (extra && pill));
  return (
    <header className={full ? 'hdr hdr--full' : 'hdr'}>
      {full ? <TopBar right={extra ?? pill} /> : muted || pill || extra ? (
        <div className="hdr__top">
          <span className="hdr__muted">{muted}</span>
          {extra ?? pill}
        </div>
      ) : null}
      <h1 className="month">
        {title}
        {accent ? <> <span className="hdr__accent">{accent}</span></> : null}
      </h1>
      {below ? (
        <div className="month-meta">
          {extra ? pill : null}
          {muted ? <span className="month-meta__muted">{muted}</span> : null}
        </div>
      ) : null}
    </header>
  );
}
