import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import { IconChevronRight } from '../../components/icons';
import { SymbolIcon } from '../../components/Symbol';
import { billsToRegister, expectedShare } from '../../domain/bills';
import { addDays, diffDays, formatShortDate } from '../../domain/dates';
import { fixedThisMonth } from '../../domain/insights';
import { formatEuro } from '../../domain/money';
import { recurringRows } from '../../domain/recurring';
import type { Bill, Cents, ISODate, MonthlyItem, Period, Recurring, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';

const MAX = 5;
type Item = { id: string; name: string; amount: Cents; date: ISODate | null; note: string; late: boolean };

const monthName = (id: string) => it.months.long[Number(id.slice(5, 7)) - 1] ?? id;

/** "In arrivo": le spese fisse ancora da pagare fino allo stipendio. Le bollette con la tua quota, senza giorno. */
export function UpcomingCard({ period, recurring, bills, items: monthly, pocket, txs, now }: {
  period: Period; recurring: Recurring[]; bills: Bill[]; items: MonthlyItem[]; pocket: Cents; txs: Transaction[]; now: ISODate;
}) {
  const subs = recurringRows(recurring, period, txs, now).filter((r) => r.status.kind === 'upcoming' && r.recurring.active);
  const items: Item[] = [
    ...billsToRegister(bills, txs, period.id).map(({ bill, month, late }) => ({
      id: `${bill.id}-${month}`, name: bill.name, amount: expectedShare(bill), date: null, late,
      note: late ? it.casa.toRegisterOf(monthName(month)) : it.est.toRegister,
    })),
    ...subs.map((r) => ({ id: r.recurring.id, name: r.recurring.name, amount: r.recurring.amount, date: r.date ?? r.shownDate, note: '', late: false })),
  ].sort((a, b) => Number(b.late) - Number(a.late) || (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const next = items.find((i) => i.date);
  const total = items.reduce((s, i) => s + i.amount, 0);
  // La Pocket copre solo le sue: con addebiti da altri conti si dice solo il totale.
  const missing = -fixedThisMonth({ recurrings: recurring, bills, items: monthly, period, periodTxs: txs, today: now, pocket }).forLater;
  const elsewhere = subs.some((r) => r.recurring.payFrom);
  const tag = items.length === 0 ? '' : missing > 0 ? it.upcoming.missing(formatEuro(missing)) : elsewhere ? formatEuro(total) : it.upcoming.covered(formatEuro(total));
  const when = (date: ISODate) => {
    const n = diffDays(now, date);
    return n <= 0 ? it.upcoming.today : n === 1 ? it.upcoming.tomorrow : it.upcoming.inDays(n);
  };
  const hidden = items.length - MAX;
  return (
    <section className="card home-card home-card--list" aria-labelledby="due-title">
      <div className="home-card__head"><h2 id="due-title">{it.upcoming.title}</h2><span className={missing > 0 ? 'is-warn' : undefined}>{tag}</span></div>
      <ul className="upcoming">
        {items.length === 0 ? <li className="upcoming__row"><span>{it.est.dueNone}</span></li> : null}
        {items.slice(0, MAX).map((i) => (
          <li key={i.id} className={i === next ? 'upcoming__row is-next' : 'upcoming__row'}>
            <span className="upcoming__when">{i === next ? when(i.date!) : i.date ? formatShortDate(i.date) : <SymbolIcon id="receipt" size={20} />}</span>
            <span className="upcoming__name">{i.name}{i.note ? <small>{i.note}</small> : null}</span>
            <span className="upcoming__amount">{formatEuro(i.amount)}</span>
          </li>
        ))}
        {hidden > 0 ? <li><Link to={routes.bills} className="upcoming__row upcoming__more">{it.upcoming.more(hidden)}<IconChevronRight size={16} /></Link></li> : null}
        <li className="upcoming__row is-salary">
          <span className="upcoming__when">{formatShortDate(addDays(period.calendarEnd, 1))}</span>
          <span className="upcoming__name">{it.upcoming.salary}</span><span>{it.upcoming.restart}</span>
        </li>
      </ul>
    </section>
  );
}
