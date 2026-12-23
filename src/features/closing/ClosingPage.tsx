import { useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCurrentPeriod, useEnvelopes, usePeriods, usePeriodTransactions, usePotEvents, useRecurring, useSettings } from '../../app/data';
import { routes } from '../../app/routes';
import { CapSuggestionCard } from '../../components/CapSuggestionCard';
import { InfoBox } from '../../components/InfoBox';
import { PageHeader } from '../../components/PageHeader';
import { TopBar } from '../../components/TopBar';
import { db } from '../../db/database';
import { loadDraft, saveDraft } from '../../db/openingDraft';
import { setEnvelopeCaps } from '../../db/repositories';
import { today } from '../../domain/clock';
import { formatLongRange, formatShortDate, nextMonthId } from '../../domain/dates';
import { colorVars, envelopeColors } from '../../domain/envelopeColor';
import { divergingScale, estimateRows, monthReport, takenForBudget, type EstimateRow } from '../../domain/estimates';
import { INTENTION_MAX, recentClosedIds } from '../../domain/insights';
import { formatEuro } from '../../domain/money';
import { closingPreview, suggestionsAtClosing } from '../../domain/monthEnd';
import type { OpeningDraft } from '../../domain/openingDraft';
import { nextPeriodToStart } from '../../domain/periods';
import type { Envelope, IntentionOutcome, Period, PotEvent, Recurring, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';

export function ClosingPage() {
  const period = useCurrentPeriod();
  const envelopes = useEnvelopes();
  const periods = usePeriods();
  const recurring = useRecurring();
  const settings = useSettings();
  const txs = usePeriodTransactions(period?.id ?? null);
  const events = usePotEvents(period?.calendarStart ?? null, period?.calendarEnd ?? null);
  if (period === undefined || !envelopes || !periods || !recurring || !settings || !txs || !events) return null;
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
  const next = nextPeriodToStart(period, today(), settings.periodStartDay).id;
  return <Report period={period} nextId={next} envelopes={envelopes} periods={periods} recurring={recurring} txs={txs} events={events} />;
}

type Props = { period: Period; nextId: string; envelopes: Envelope[]; periods: Period[]; recurring: Recurring[]; txs: Transaction[]; events: PotEvent[] };

/** R29 · Com'è andata: quanto hai speso contro la stima, busta per busta, il proposito, dove potevi spendere meno. */
function Report({ period, nextId, envelopes, periods, recurring, txs, events }: Props) {
  const navigate = useNavigate();
  const [raised, setRaised] = useState<string[]>([]);
  const [kept, setKept] = useState<string[]>([]);
  // Quello che scrivi qui resta anche se iOS chiude l'app mentre sei su Revolut.
  const [draft, setDraft] = useState(() => loadDraft(nextId));
  const edit = (patch: Partial<OpeningDraft>) => {
    const d = { ...draft, ...patch };
    setDraft(d);
    saveDraft(d);
  };

  const rows = estimateRows(envelopes, period, txs);
  const report = monthReport(rows, txs);
  const colors = envelopeColors(envelopes);
  const taken = takenForBudget(events, period.calendarStart, period.calendarEnd);
  const preview = closingPreview(envelopes, period, txs, recurring);
  const suggestions = suggestionsAtClosing(envelopes, periods, period, preview.leftovers);
  const month = period.name.split(' ')[0]!;
  const nextMonth = it.months.long[Number(nextMonthId(period.id).slice(5, 7)) - 1] ?? '';
  const keepPeriods = [period.id, ...recentClosedIds(periods.filter((p) => p.id !== period.id), 2)];
  const { outcome, intention } = draft;

  function next() {
    const q = new URLSearchParams({ chiuso: '1' });
    if (intention.trim()) q.set('proposito', intention.trim());
    if (outcome) q.set('esito', outcome);
    if (kept.length > 0) q.set('tieni', kept.join(','));
    navigate(`${routes.opening}?${q.toString()}`);
  }

  async function raiseCap(envelope: Envelope, cap: number) {
    await setEnvelopeCaps(db, { [envelope.id]: cap });
    // La stima nuova è quella da proporre: toglie quella eventualmente già ritoccata in Inizia il mese.
    const { [envelope.id]: _, ...caps } = draft.caps;
    edit({ caps });
    setRaised((r) => [...r, envelope.id]);
  }

  return (
    <>
      <PageHeader
        full
        title={today() >= period.calendarEnd ? it.report.finished(month) : it.report.soFar(month)}
        accent={report.total > 0 ? it.report.above(formatEuro(report.total)) : report.total < 0 ? it.report.below(formatEuro(-report.total)) : it.report.exact}
        chip={{ text: formatLongRange(period.calendarStart, period.calendarEnd) }}
      />
      <div className="stack">
        <SpentHero spent={rows.reduce((s, r) => s + r.spent, 0)} estimate={rows.reduce((s, r) => s + r.estimate, 0)} taken={taken} />

        <section className="card tight" aria-labelledby="report-rows">
          <div className="card-head"><h2 id="report-rows">{it.report.byEnvelope}</h2><span>{it.report.byEnvelopeTag}</span></div>
          <DiffRows rows={report.rows} colors={colors} />
          {report.overCount > 0 && report.underCount > 0 ? (
            <p className="card-note">{it.report.split(report.overCount, formatEuro(report.overSum), report.underCount, formatEuro(-report.underSum))}</p>
          ) : null}
        </section>

        {period.intention ? (
          <section className="card card--notte told" aria-labelledby="told">
            <h2 id="told">{it.report.told}</h2>
            <p className="told__text">{period.intention}</p>
            <div className="told__answers" role="radiogroup" aria-label={it.insights.intentionCheckLabel}>
              {(['done', 'partly', 'no'] as const).map((o) => (
                <button key={o} type="button" role="radio" aria-checked={outcome === o} onClick={() => edit({ outcome: outcome === o ? null : (o satisfies IntentionOutcome) })}>
                  {it.insights.outcomes[o]}
                </button>
              ))}
            </div>
            <p role="status">{outcome ? it.report.answers(nextMonth)[outcome] : it.report.howDidIt}</p>
          </section>
        ) : null}

        {report.cuts.length > 0 ? (
          <section className="card tight" aria-labelledby="report-cuts">
            <div className="card-head"><h2 id="report-cuts">{it.report.cutsTitle}</h2></div>
            <ul className="cut-list">
              {report.cuts.flatMap((c) => c.txs.map((t) => (
                <li key={t.id}>
                  <span><b>{t.note || c.envelope.name}</b>{c.envelope.name}, {formatShortDate(t.date)}</span>
                  <strong>{formatEuro(t.amount)}</strong>
                </li>
              )))}
            </ul>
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
              raise={<button type="button" className="white-button" onClick={() => void raiseCap(envelope, s.suggestedCap)}>{it.closing.raiseCap(formatEuro(s.suggestedCap))}</button>}
              onKeep={() => setKept((k) => (k.includes(envelope.id) ? k : [...k, envelope.id]))}
            />
          );
        })}

        <section className="card tight">
          <div className="card-head"><h2><label htmlFor="intention">{it.insights.intentionQuestion(nextMonth)}</label></h2></div>
          <input
            id="intention"
            className="text-input"
            type="text"
            value={intention}
            maxLength={INTENTION_MAX}
            placeholder={it.insights.intentionPlaceholder}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => edit({ intention: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
          />
          <p className="card-note">{it.insights.intentionHint}</p>
        </section>

        <button type="button" className="primary-button is-tall" onClick={next}>{it.report.continue(nextMonth)}</button>
      </div>
    </>
  );
}

function SpentHero({ spent, estimate, taken }: { spent: number; estimate: number; taken: number }) {
  const percent = estimate > 0 ? Math.round((Math.max(0, spent) / estimate) * 100) : null;
  const over = spent > estimate;
  const text = formatEuro(spent);
  return (
    <section className="card card--viola spent-hero" aria-labelledby="spent-all">
      <div className="hero-water__head">
        <h2 id="spent-all">{it.report.spentAll}</h2>
        {percent !== null ? <span className={over ? 'pill-mark is-warn' : 'pill-mark'}>{it.report.percent(percent)}</span> : null}
      </div>
      <p className={text.length > 10 ? 'hero-water__amount is-xlong' : text.length > 7 ? 'hero-water__amount is-long' : 'hero-water__amount'}>{text}</p>
      <div className={over ? 'spent-hero__bar is-warn' : 'spent-hero__bar'} aria-hidden="true"><i style={{ width: `${Math.min(100, percent ?? 0)}%` }} /></div>
      <p>{it.report.on(formatEuro(estimate))}.{taken > 0 ? ` ${it.report.taken(formatEuro(taken))}` : ''}</p>
    </section>
  );
}

/** Una riga per busta, dalla più sopra la stima: la barra parte dallo zero, a destra sopra, a sinistra sotto. */
function DiffRows({ rows, colors }: { rows: EstimateRow[]; colors: ReturnType<typeof envelopeColors> }) {
  const { zero, perCent } = divergingScale(rows.map((r) => r.diff));
  return (
    <ul className="diff-list">
      {rows.map((r) => {
        const width = Math.abs(r.diff) * perCent;
        return (
          <li key={r.envelope.id} className={r.diff > 0 ? 'is-above' : undefined} style={colorVars(colors.get(r.envelope.id)) as CSSProperties}>
            <span className="diff-list__name">{r.envelope.shortName || r.envelope.name}<small>{it.report.spentOf(formatEuro(r.spent), formatEuro(r.estimate))}</small></span>
            <span className="diff-list__bar" aria-hidden="true">
              <i style={{ left: `${r.diff > 0 ? zero : zero - width}%`, width: `${width}%` }} />
              <span style={{ left: `${zero}%` }} />
            </span>
            <strong>{r.diff === 0 ? formatEuro(0) : formatEuro(r.diff, { sign: 'always' })}</strong>
          </li>
        );
      })}
    </ul>
  );
}
