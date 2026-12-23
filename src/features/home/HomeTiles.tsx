import { Link } from 'react-router-dom';
import { routes } from '../../app/routes';
import { reservedTotal } from '../../domain/goals';
import { totalDebt, totalOwed } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import { potsTotal, type PotLine } from '../../domain/pots';
import type { Goal, Loan } from '../../domain/types';
import { it } from '../../i18n/it';

/** I quattro riquadri: Pocket (saldo di Revolut, senza prestiti), Spese fisse, Obiettivi, Prestiti. */
export function HomeTiles({ lines, goals, loans }: { lines: PotLine[]; goals: Goal[]; loans: Loan[] }) {
  const pots = lines.filter((l) => l.id !== 'bills');
  const [first, second] = pots;
  const potsName = !first ? it.pot.title : !second ? first.name : pots.length === 2 ? it.tiles.two(first.name, second.name) : it.tiles.many(first.name);
  const debt = totalDebt(loans);
  const tiles = [
    { key: 'pots', to: routes.pots, name: potsName, value: potsTotal(pots) },
    { key: 'bills', to: routes.bills, name: it.tiles.bills, value: lines.find((l) => l.id === 'bills')?.balance ?? 0 },
    { key: 'goals', to: routes.goals, name: it.goals.title, value: reservedTotal(goals) },
    { key: 'loans', to: routes.loans, name: it.tiles.loans, value: totalOwed(loans), note: debt > 0 ? it.home.youOwe(formatEuro(debt)) : null },
  ];
  return (
    <nav className="home-tiles" aria-label={it.tiles.label}>
      {tiles.map((t) => (
        <Link key={t.key} to={t.to} className={`home-tile home-tile--${t.key}`}>
          <span className="home-tile__name">{t.name}</span>
          {t.note ? <span className="home-tile__note">{t.note}</span> : null}
          <span className="home-tile__value">{formatEuro(t.value)}</span>
        </Link>
      ))}
    </nav>
  );
}
