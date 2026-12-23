import { PageHeader } from './PageHeader';

type Props = { title: string; subtitle: string };

/** Intestazione di Chiusura e Inizio: indietro, pillola con il periodo del mese, titolo. */
export function MonthHeader({ title, subtitle }: Props) {
  return <PageHeader full title={title} chip={{ text: subtitle }} />;
}
