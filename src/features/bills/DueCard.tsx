import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import { IconCheck } from '../../components/icons';
import { billMonthOf, billsToRegister, expectedShare, isPeriodic } from '../../domain/bills';
import { formatShortDate, parseISODate } from '../../domain/dates';
import { formatEuro } from '../../domain/money';
import type { RecurringRow } from '../../domain/recurring';
import type { Bill, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';
import { monthName } from '../history/monthNames';

type Props = {
  bills: Bill[];
  rows: RecurringRow[];
  /** movimenti del mese aperto */
  txs: Transaction[];
  current: string;
  /** voci a cui servono i soldi che restano nella Pocket */
  laterNames: string[];
  accountName: (id: string) => string | null;
  onRegister: (bill: Bill, month: string) => void;
};

/**
 * "Da pagare": le bollette del mese con la tua parte (la spunta apre Registra, con l'importo vero) e gli
 * addebiti che devono ancora passare, che si scalano da soli e quindi non hanno spunta.
 */
export function DueCard({ bills, rows, txs, current, laterNames, accountName, onRegister }: Props) {
  const due = billsToRegister(bills, txs, current);
  const paid = bills.flatMap((bill) => {
    const tx = txs.filter((t) => t.billId === bill.id && t.type === 'expense' && (isPeriodic(bill) || billMonthOf(t) === current)).sort((a, b) => b.date.localeCompare(a.date))[0];
    return tx ? [{ bill, tx }] : [];
  });
  const charges = rows.filter((r) => r.status.kind === 'upcoming').sort((a, b) => a.shownDate.localeCompare(b.shownDate));
  if (due.length + paid.length + charges.length === 0) return null;
  return (
    <section className="card tight" aria-labelledby="due-now">
      <div className="card-head"><h2 id="due-now">{it.fixed.toPay}</h2><span>{it.fixedPage.yourPart}</span></div>
      <ul className="pay-list">
        {due.map(({ bill, month, late }) => (
          <li key={`${bill.id}-${month}`}>
            <span className="pay-list__text"><b>{bill.name}</b><span className={late ? 'is-over' : undefined}>{late ? it.casa.toRegisterOf(monthName(month)) : it.casa.toRegister}</span></span>
            <span className="pay-list__amount">{formatEuro(expectedShare(bill))}</span>
            <button type="button" className="pay-list__tick" aria-label={it.fixedPage.registerLabel(bill.name)} onClick={() => onRegister(bill, isPeriodic(bill) ? current : month)}><i /></button>
          </li>
        ))}
        {charges.map((r) => (
          <li key={r.recurring.id}>
            <span className="pay-list__text">
              <b>{r.recurring.name}</b>
              <span>{it.fixedPage.autoCharge(parseISODate(r.shownDate).d, r.recurring.payFrom ? accountName(r.recurring.payFrom) : null)}</span>
            </span>
            <span className="pay-list__amount is-last">{formatEuro(r.recurring.amount)}</span>
          </li>
        ))}
        {paid.map(({ bill, tx }) => (
          <li key={`${bill.id}-paid`} className="is-paid">
            <span className="pay-list__text"><b>{bill.name}</b><span>{it.casa.registeredOn(formatShortDate(tx.date))}</span></span>
            <span className="pay-list__amount">{formatEuro(tx.amount)}</span>
            <Link className="pay-list__tick" to={`${routes.entry}?id=${encodeURIComponent(tx.id)}`} aria-label={it.fixedPage.paidLabel(bill.name)}><i><IconCheck size={16} /></i></Link>
          </li>
        ))}
      </ul>
      {laterNames.length > 0 ? <p className="card-note">{it.fixedPage.laterFor(laterNames.join(', '))}</p> : null}
    </section>
  );
}
