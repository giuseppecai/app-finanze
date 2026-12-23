import { useCountUp } from '../../components/motion';
import { Water } from '../../components/Water';
import { addDays, formatLongDate } from '../../domain/dates';
import type { FreeToSpend } from '../../domain/freeToSpend';
import { formatEuro } from '../../domain/money';
import type { ISODate, Period } from '../../domain/types';
import { it } from '../../i18n/it';

/** "Liberi da spendere": l'acqua è quanto resta, sotto il conto in chiaro. */
export function FreeCard({ free, period, today }: { free: FreeToSpend; period: Period; today: ISODate }) {
  const [whole, cents] = formatEuro(useCountUp('home:free', free.free)).split(',');
  const long = formatEuro(free.free).length > 8;
  const oneCommitted = free.committed.length === 1 ? free.committed[0]!.name : it.free.committed;
  const committed = free.committed.reduce((s, c) => s + c.left, 0);
  const parts = [
    { name: it.free.budget, value: formatEuro(free.budget) },
    { name: it.free.spent, value: formatEuro(-free.spent) },
    ...(committed > 0 ? [{ name: oneCommitted, value: formatEuro(-committed) }] : []),
  ];
  return (
    <Water level={free.level} className="free" label={it.free.label}>
      <div className="free__head">
        <span className="free__label">{it.free.label}</span>
        <span className={`status-pill status-pill--${free.status}`}>{it.free.status[free.status]}</span>
      </div>
      <div>
        <p className={long ? 'free__amount free__amount--long' : 'free__amount'}>
          <span className="visually-hidden">{formatEuro(free.free)}</span>
          <span aria-hidden="true">{whole}{cents ? <small>,{cents}</small> : null}</span>
        </p>
        <p className="free__until">{today > period.calendarEnd ? it.free.untilSalary : it.free.until(formatLongDate(addDays(period.calendarEnd, 1)))}</p>
      </div>
      <dl className="free__sum">
        {parts.map((p) => <div key={p.name}><dt>{p.name}</dt><dd>{p.value}</dd></div>)}
      </dl>
    </Water>
  );
}
