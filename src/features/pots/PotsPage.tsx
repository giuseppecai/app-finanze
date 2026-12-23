import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCurrentPeriod, useGoals, useLoans, usePotEvents, usePots, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { BottomSheet } from '../../components/BottomSheet';
import { HeroWater } from '../../components/HeroWater';
import { IconChevronRight } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { PotSheet, type PotTarget } from '../../components/PotSheet';
import { potFlows, savingsWithLoans } from '../../domain/estimates';
import { GOALS_POT, reservedTotal } from '../../domain/goals';
import { totalOwed } from '../../domain/loans';
import { formatEuro } from '../../domain/money';
import { potLines, potsTotal, type PotLine } from '../../domain/pots';
import { FIXED_POTS, fundsDestinations } from '../../domain/settings';
import { symbolFor } from '../../domain/symbols';
import { it } from '../../i18n/it';
import { NewPotForm, PotEditForm } from '../settings/DataSection';

const SAVINGS = 'savings';
const BILLS = 'bills';

/** Pocket (R30, R31, R34): i saldi che vedi su Revolut. Tocco → Metti / Prendi / Correggi. */
export function PotsPage() {
  const period = useCurrentPeriod();
  const pots = usePots();
  const loans = useLoans();
  const settings = useSettings();
  const goals = useGoals();
  const events = usePotEvents(period?.calendarStart ?? null, period?.calendarEnd ?? null);
  const [selected, setSelected] = useState(SAVINGS);
  const [target, setTarget] = useState<PotTarget | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  if (period === undefined || !pots || !loans || !settings || !goals || !events) return null;

  const lines = potLines(pots, settings.monthlyItems);
  // Il saldo della Pocket Obiettivi non è salvato: è la somma degli obiettivi aperti (R34).
  const cards: PotLine[] = [...lines, { id: GOALS_POT, name: it.goals.title, balance: reservedTotal(goals) }];
  const total = potsTotal(cards);
  const shown = lines.find((l) => l.id === selected) ?? lines[0]!;
  const share = total > 0 ? Math.max(0, shown.balance) / total : 0;
  const owed = totalOwed(loans);
  const flows = period ? potFlows(events, shown.id, period.calendarStart, period.calendarEnd) : { in: 0, out: 0 };
  const moved = [flows.in > 0 ? `+ ${formatEuro(flows.in)}` : null, flows.out > 0 ? `− ${formatEuro(flows.out)}` : null].filter(Boolean).join(' ');
  const quota = settings.monthlyItems.find((i) => i.id === shown.id && !i.archived)?.amount ?? 0;
  const hint = moved && period ? it.pot.movedIn(period.name.split(' ')[0]!.toLowerCase(), moved) : quota > 0 ? it.pot.monthlyQuota(formatEuro(quota)) : null;

  const edited = lines.find((l) => l.id === editing);

  function open(line: PotLine) {
    setSelected(line.id);
    setTarget({ id: line.id, name: line.name, balance: line.balance });
  }

  return (
    <>
      <PageHeader full title={it.pot.headline(formatEuro(total))} accent={it.pot.inSight(shown.name)} chip={{ text: it.pot.onRevolutChip }} />
      <div className="stack">
        <HeroWater
          id={`pot:${shown.id}`}
          title={shown.name}
          pill={share > 0 ? it.pot.share(Math.round(share * 100)) : null}
          amount={shown.balance}
          level={share}
          sub={(
            <>
              {shown.id === SAVINGS && owed > 0 ? <p>{it.pot.withLoans(formatEuro(savingsWithLoans(shown.balance, owed)))}</p> : null}
              {hint ? <p>{hint}</p> : null}
            </>
          )}
        />
        <ul className="pot-grid" aria-label={it.pot.title}>
          {cards.map((l) => {
            const body = <><span>{l.name}</span><b className={l.balance < 0 ? 'is-over' : undefined}>{formatEuro(l.balance)}</b></>;
            const page = l.id === GOALS_POT ? routes.goals : l.id === BILLS ? routes.bills : null;
            return (
              <li key={l.id}>
                {page
                  ? <Link to={page} className={`pot-card pot-card--${l.id}`}><IconChevronRight size={16} className="pot-card__chev" />{body}</Link>
                  : <button type="button" className={`pot-card pot-card--${l.id}`} aria-pressed={l.id === shown.id} aria-label={it.pot.rowLabel(l.name, formatEuro(l.balance))} onClick={() => open(l)}>{body}</button>}
              </li>
            );
          })}
        </ul>
        <p className="page-note">{it.pot.pageHint}</p>
        {owed > 0 ? (
          <Link to={routes.loans} className="card link-card">
            <span className="link-card__text"><b>{it.home.loansToGet}</b><span>{it.pot.loansHint}</span></span>
            <span className="link-card__amount">{formatEuro(owed)}</span>
            <IconChevronRight size={18} />
          </Link>
        ) : null}
        <button type="button" className="soft-button" onClick={() => setCreating(true)}>{it.accounts2.newPocket}</button>
      </div>
      <PotSheet target={target} onClose={() => setTarget(null)} from={period?.calendarStart ?? null} to={period?.calendarEnd ?? null}
        onEdit={target ? { label: FIXED_POTS.includes(target.id) ? it.settings.editPotFixed : it.settings.editPot, run: () => { setTarget(null); setEditing(target.id); } } : undefined}
      />
      <BottomSheet open={edited !== undefined} onClose={() => setEditing(null)} title={edited?.name ?? ''}>
        {edited ? (
          <PotEditForm
            pot={{ ...edited, icon: symbolFor(edited) }}
            destinations={fundsDestinations(lines, edited.id, period !== null, it.funds.unassignedName)}
            balances={Object.fromEntries(lines.map((l) => [l.id, l.balance]))}
            onDone={() => { setEditing(null); setSelected(SAVINGS); }}
          />
        ) : null}
      </BottomSheet>
      <BottomSheet open={creating} onClose={() => setCreating(false)} title={it.settings.newPotTitle}>
        {creating ? <NewPotForm onDone={() => setCreating(false)} /> : null}
      </BottomSheet>
    </>
  );
}
