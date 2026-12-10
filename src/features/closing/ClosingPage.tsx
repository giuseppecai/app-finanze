import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCurrentPeriod, useEnvelopes, usePeriods, usePeriodTransactions, usePotEvents, useRecurring } from '../../app/data';
import { routes } from '../../app/routes';
import { CapSuggestionCard } from '../../components/CapSuggestionCard';
import { InfoBox } from '../../components/InfoBox';
import { MonthHeader } from '../../components/MonthHeader';
import { TopBar } from '../../components/TopBar';
import { db } from '../../db/database';
import { setEnvelopeCaps } from '../../db/repositories';
import { formatLongRange, formatShortDate, nextMonthId } from '../../domain/dates';
import { estimateRows, monthReport, takenForBudget } from '../../domain/estimates';
import { INTENTION_MAX, recentClosedIds } from '../../domain/insights';
import { formatEuro, formatEuroWhole } from '../../domain/money';
import { closingPreview, suggestionsAtClosing } from '../../domain/monthEnd';
import type { Envelope, IntentionOutcome, Period, PotEvent, Recurring, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';

export function ClosingPage() {
  const period = useCurrentPeriod();
  const envelopes = useEnvelopes();
  const periods = usePeriods();
  const recurring = useRecurring();
  const txs = usePeriodTransactions(period?.id ?? null);
  const events = usePotEvents(period?.calendarStart ?? null, period?.calendarEnd ?? null);
  if (period === undefined || !envelopes || !periods || !recurring || !txs || !events) return null;
  if (!period) {
    return (
      <>
        <TopBar />
        <div className="placeholder">
          <p>{it.closing.noPeriod}</p>
          <Link to={routes.home} className="text-link">{it.home.envelopes} →</Link>
        </div>
      </>
    );
  }
  return <Report period={period} envelopes={envelopes} periods={periods} recurring={recurring} txs={txs} events={events} />;
}

type Props = { period: Period; envelopes: Envelope[]; periods: Period[]; recurring: Recurring[]; txs: Transaction[]; events: PotEvent[] };

/** R29 · Com'è andata: busta per busta contro la stima, dove potevi spendere meno, il proposito. */
function Report({ period, envelopes, periods, recurring, txs, events }: Props) {
  const navigate = useNavigate();
  const [raised, setRaised] = useState<string[]>([]);
  const [kept, setKept] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<IntentionOutcome | null>(null);
  const [intention, setIntention] = useState('');

  const rows = estimateRows(envelopes, period, txs);
  const report = monthReport(rows, txs);
  const taken = takenForBudget(events, period.calendarStart, period.calendarEnd);
  const preview = closingPreview(envelopes, period, txs, recurring);
  const suggestions = suggestionsAtClosing(envelopes, periods, period, preview.leftovers);
  const month = period.name.toLowerCase();
  const nextMonth = it.months.long[Number(nextMonthId(period.id).slice(5, 7)) - 1] ?? '';
  const keepPeriods = [period.id, ...recentClosedIds(periods.filter((p) => p.id !== period.id), 2)];
  const max = Math.max(1, ...report.rows.map((r) => Math.abs(r.diff)));

  function next() {
    const q = new URLSearchParams({ chiuso: '1' });
    if (intention.trim()) q.set('proposito', intention.trim());
    if (outcome) q.set('esito', outcome);
    if (kept.length > 0) q.set('tieni', kept.join(','));
    navigate(`${routes.opening}?${q.toString()}`);
  }

  async function raiseCap(envelope: Envelope, cap: number) {
    await setEnvelopeCaps(db, { [envelope.id]: cap });
    setRaised((r) => [...r, envelope.id]);
  }

  return (
    <div className="flow">
      <MonthHeader title={it.report.title(month)} subtitle={formatLongRange(period.calendarStart, period.calendarEnd)} />

      <section className="hero" aria-label={it.report.vsEstimate}>
        <p className="hero__label">{it.report.vsEstimate}</p>
        <p className={report.total > 0 ? 'hero__amount hero__amount--medium is-over' : 'hero__amount hero__amount--medium'}>
          {formatEuroWhole(report.total, { sign: 'always' })}
          <span className="hero-amount__of">{it.report.on(formatEuroWhole(rows.reduce((s, r) => s + r.estimate, 0)))}</span>
        </p>
        <div className="hero-foot hero-foot--stack">
          <span>{it.report.split(report.overCount, formatEuroWhole(report.overSum), report.underCount, formatEuroWhole(-report.underSum))}</span>
          {taken > 0 ? <span>{it.report.taken(formatEuroWhole(taken))}</span> : null}
        </div>
      </section>

      <section className="sec" aria-labelledby="report-rows">
        <div className="sec-head"><h2 id="report-rows">{it.report.byEnvelope}</h2><span className="sec-tag">{it.report.byEnvelopeTag}</span></div>
        <ul className="card report-list">
          {report.rows.map((r) => {
            const w = (Math.abs(r.diff) / max) * 50;
            return (
              <li key={r.envelope.id} className={r.diff > 0 ? 'report-row is-over' : 'report-row'}>
                <span className="report-row__name">
                  {r.envelope.shortName || r.envelope.name}
                  <small>{it.report.spentOf(formatEuroWhole(r.spent), formatEuroWhole(r.estimate))}</small>
                </span>
                <span className="report-row__bar" aria-hidden="true">
                  <span className="report-row__zero" />
                  <i style={r.diff >= 0 ? { left: '50%', width: `${w}%` } : { left: `${50 - w}%`, width: `${w}%` }} />
                </span>
                <span className="report-row__val">{r.diff === 0 ? formatEuroWhole(0) : formatEuroWhole(r.diff, { sign: 'always' })}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {report.cuts.length > 0 ? (
        <section className="sec" aria-labelledby="report-cuts">
          <div className="sec-head"><h2 id="report-cuts">{it.report.cutsTitle}</h2></div>
          <ul className="card due-list">
            {report.cuts.flatMap((c) => c.txs.map((t) => (
              <li key={t.id} className="report-cut">
                <span className="due-name">
                  {t.note || c.envelope.name}
                  <small className="report-cut__meta">{c.envelope.name} · {formatShortDate(t.date)}</small>
                </span>
                <span className="due-amt">{formatEuro(t.amount)}</span>
              </li>
            )))}
          </ul>
        </section>
      ) : (
        <InfoBox>{it.report.allWithin}</InfoBox>
      )}

      {period.intention ? (
        <section className="card intention-check" aria-label={it.insights.intentionCheckLabel}>
          <p className="intention-check__text">{it.insights.intentionCheck(month, period.intention)}</p>
          <div className="segmented" role="radiogroup" aria-label={it.insights.intentionCheckLabel}>
            {(['done', 'partly', 'no'] as const).map((o) => (
              <button key={o} type="button" role="radio" aria-checked={outcome === o} className="segmented__option" onClick={() => setOutcome(outcome === o ? null : o)}>
                {it.insights.outcomes[o]}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {suggestions.map((s) => {
        const envelope = envelopes.find((e) => e.id === s.envelopeId);
        if (!envelope) return null;
        if (raised.includes(envelope.id)) {
          return <InfoBox key={s.envelopeId}>{it.closing.capRaised(envelope.name, formatEuro(envelope.cap))}</InfoBox>;
        }
        if (envelope.cap >= s.suggestedCap) return null;
        return (
          <CapSuggestionCard
            key={s.envelopeId}
            envelope={envelope}
            suggestion={s}
            periodIds={keepPeriods}
            raise={
              <button type="button" className="insight__action insight__action--primary" onClick={() => void raiseCap(envelope, s.suggestedCap)}>
                {it.closing.raiseCap(formatEuro(s.suggestedCap))}
              </button>
            }
            onKeep={() => setKept((k) => (k.includes(envelope.id) ? k : [...k, envelope.id]))}
          />
        );
      })}

      <section className="card intention-field">
        <label htmlFor="intention" className="intention-field__label">{it.insights.intentionQuestion(nextMonth)}</label>
        <input
          id="intention"
          className="text-input"
          type="text"
          value={intention}
          maxLength={INTENTION_MAX}
          placeholder={it.insights.intentionPlaceholder}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setIntention(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
        />
        <p className="intention-field__hint">{it.insights.intentionHint}</p>
      </section>

      <div className="flow__spacer" />
      <button type="button" className="primary-button" onClick={next}>{it.report.continue(nextMonth)}</button>
    </div>
  );
}
