import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEnvelopes, usePots, useRecurring } from '../../app/data';
import { routes } from '../../app/routes';
import { AmountField } from '../../components/AmountField';
import { IconShare, IconTrash } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { Switch } from '../../components/Switch';
import { db } from '../../db/database';
import { newId, replaceRecurring, setPotBalances, updateSettings } from '../../db/repositories';
import { nowISO } from '../../domain/clock';
import { formatEuro, parseEuro, amountText } from '../../domain/money';
import { monthlyTotal } from '../../domain/recurring';
import type { Cents, Envelope, Pot, PotId, Recurring } from '../../domain/types';
import { it } from '../../i18n/it';
import { CapsEditor } from '../settings/CapsEditor';

/** Primo avvio: buste, abbonamenti, salvadanai; poi "Inizio del mese". */
export function OnboardingPage() {
  const envelopes = useEnvelopes();
  const recurring = useRecurring();
  const pots = usePots();
  const [step, setStep] = useState(0);
  if (!envelopes || !recurring || !pots) return null;

  return (
    <>
      {step === 0 ? <EnvelopesStep envelopes={envelopes} onNext={() => setStep(1)} /> : null}
      {step === 1 ? <RecurringStep initial={recurring} envelopes={envelopes} onBack={() => setStep(0)} onNext={() => setStep(2)} /> : null}
      {step === 2 ? <PotsStep pots={pots} onBack={() => setStep(1)} /> : null}
    </>
  );
}

/** Intestazione di ogni passo: a che punto sei, la domanda e la risposta di adesso. */
function StepHeader({ step, title, accent }: { step: number; title: string; accent: string }) {
  const steps = it.onboarding.steps;
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <>
      <PageHeader muted={it.onboarding.welcome} chip={{ text: it.onboarding.step(step + 1, steps.length) }} title={title} accent={accent} />
      <ol className="welcome-steps" aria-label={it.onboarding.stepsLabel}>
        {steps.map((s, i) => <li key={s} className={i <= step ? 'is-done' : undefined} aria-current={i === step ? 'step' : undefined}>{s}</li>)}
      </ol>
    </>
  );
}

function EnvelopesStep({ envelopes, onNext }: { envelopes: Envelope[]; onNext: () => void }) {
  const active = envelopes.filter((e) => !e.archived);
  const [caps, setCaps] = useState<Record<string, Cents>>({});
  const total = active.reduce((s, e) => s + (caps[e.id] ?? e.cap), 0);
  return (
    <>
      <StepHeader step={0} title={it.onboarding.envelopesTitle} accent={it.onboarding.perMonth(formatEuro(total))} />
      <div className="stack">
        <p className="page-note">{it.onboarding.envelopesText}</p>
        <CapsEditor envelopes={active} caps={caps} onCap={(id, cap) => setCaps((c) => ({ ...c, [id]: cap }))} />
        <button type="button" className="primary-button is-tall" onClick={onNext}>{it.onboarding.next}</button>
      </div>
    </>
  );
}

type RecurringDraft = { id: string; name: string; amount: string; dayOfMonth: number; active: boolean; base: Recurring | null };

function toDraft(r: Recurring): RecurringDraft {
  return { id: r.id, name: r.name, amount: amountText(r.amount), dayOfMonth: r.dayOfMonth, active: r.active, base: r };
}

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

function RecurringStep({ initial, envelopes, onBack, onNext }: { initial: Recurring[]; envelopes: Envelope[]; onBack: () => void; onNext: () => void }) {
  const [drafts, setDrafts] = useState<RecurringDraft[]>(() => initial.slice().sort((a, b) => a.dayOfMonth - b.dayOfMonth).map(toDraft));
  const [error, setError] = useState<string | null>(null);
  // Gli abbonamenti nuovi vanno nella busta degli abbonamenti (o nell'ultima impegnata).
  const defaultEnvelope = initial[0]?.envelopeId ?? envelopes.filter((e) => e.kind === 'committed').at(-1)?.id ?? envelopes[0]?.id ?? '';

  const update = (id: string, patch: Partial<RecurringDraft>) => setDrafts((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  const parsed = drafts.map((d) => ({ d, amount: parseEuro(d.amount) }));
  const valid = parsed.every(({ d, amount }) => d.name.trim() !== '' && amount !== null && amount > 0);
  const total = monthlyTotal(parsed.map(({ d, amount }) => ({ ...(d.base ?? ({} as Recurring)), amount: amount ?? 0, active: d.active })));

  async function next() {
    if (!valid) {
      setError(it.onboarding.recurringInvalid);
      return;
    }
    const createdAt = nowISO();
    await replaceRecurring(
      db,
      parsed.map(({ d, amount }) => ({
        id: d.id,
        name: d.name.trim(),
        amount: amount ?? 0,
        dayOfMonth: d.dayOfMonth,
        frequency: d.base?.frequency ?? 1,
        anchorMonth: d.base?.anchorMonth ?? null,
        active: d.active,
        envelopeId: d.base?.envelopeId ?? defaultEnvelope,
        card: d.base?.card ?? 'extra',
        createdAt: d.base?.createdAt ?? createdAt,
      })),
    );
    onNext();
  }

  return (
    <>
      <StepHeader step={1} title={it.onboarding.recurringTitle} accent={it.onboarding.perMonth(formatEuro(total))} />
      <div className="stack">
        <p className="page-note">{it.onboarding.recurringText}</p>
        {drafts.map((d) => {
          const amount = parseEuro(d.amount);
          return (
            <section key={d.id} className="card tight sub-card" aria-label={d.name || it.onboarding.recurringNew}>
              <div className="sub-card__head">
                <input
                  className="text-input"
                  aria-label={it.onboarding.recurringName}
                  value={d.name}
                  placeholder={it.onboarding.recurringNew}
                  onChange={(e) => update(d.id, { name: e.target.value })}
                />
                <button type="button" className="round-button" aria-label={`${it.onboarding.recurringRemove} ${d.name}`} onClick={() => setDrafts((ds) => ds.filter((x) => x.id !== d.id))}><IconTrash /></button>
              </div>
              <div className="recurring-form__grid">
                <AmountField id={`rec-amount-${d.id}`} label={it.onboarding.recurringAmount} value={d.amount} onChange={(v) => update(d.id, { amount: v })} invalid={d.amount !== '' && !amount} />
                <div className="select-field">
                  <label htmlFor={`rec-day-${d.id}`}>{it.onboarding.recurringDay}</label>
                  <select id={`rec-day-${d.id}`} value={d.dayOfMonth} onChange={(e) => update(d.id, { dayOfMonth: Number(e.target.value) })}>
                    {DAYS.map((n) => <option key={n} value={n}>{it.settings.startDayOption(n)}</option>)}
                  </select>
                </div>
              </div>
              <Switch label={it.onboarding.recurringActive} checked={d.active} onChange={(active) => update(d.id, { active })} />
            </section>
          );
        })}
        <button type="button" className="soft-button" onClick={() => setDrafts((ds) => [...ds, { id: newId(), name: '', amount: '', dayOfMonth: 1, active: true, base: null }])}>{it.onboarding.recurringAdd}</button>
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <StepButtons onBack={onBack} onNext={() => void next()} label={it.onboarding.next} />
      </div>
    </>
  );
}

function StepButtons({ onBack, onNext, label }: { onBack: () => void; onNext: () => void; label: string }) {
  return (
    <div className="step-buttons">
      <button type="button" className="soft-button" onClick={onBack}>{it.onboarding.back}</button>
      <button type="button" className="primary-button is-tall" onClick={onNext}>{label}</button>
    </div>
  );
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

function PotsStep({ pots, onBack }: { pots: Pot[]; onBack: () => void }) {
  const navigate = useNavigate();
  // Le Pocket da chiedere: tutte tranne Bollette (si riempie con le quote delle bollette).
  const list = pots.filter((p) => p.id !== 'bills').sort((a, b) => (a.id === 'savings' ? -1 : b.id === 'savings' ? 1 : 0));
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(list.map((p) => [p.id, p.balance === 0 ? '' : amountText(p.balance)])),
  );
  const [error, setError] = useState<string | null>(null);
  const valueOf = (id: string) => values[id] ?? '';
  const parsed = list.map((p) => [p.id, valueOf(p.id).trim() === '' ? 0 : parseEuro(valueOf(p.id))] as const);
  const valid = parsed.every(([, v]) => v !== null);

  async function finish() {
    if (!valid) {
      setError(it.onboarding.potsInvalid);
      return;
    }
    await setPotBalances(db, Object.fromEntries(parsed) as Record<PotId, number>);
    await updateSettings(db, { onboardingDone: true });
    navigate(routes.opening, { replace: true });
  }

  return (
    <>
      <StepHeader step={2} title={it.onboarding.potsTitle} accent={it.onboarding.potsAccent} />
      <div className="stack">
        <section className="card tight pot-fields">
          <p className="card-note">{it.onboarding.potsText}</p>
          {list.map((p) => (
            <AmountField
              key={p.id}
              id={`pot-${p.id}`}
              label={p.name}
              placeholder="0"
              value={valueOf(p.id)}
              onChange={(v) => setValues((s) => ({ ...s, [p.id]: v }))}
              invalid={valueOf(p.id).trim() !== '' && parseEuro(valueOf(p.id)) === null}
            />
          ))}
        </section>
        {!isStandalone() ? (
          <section className="card card--notte install">
            <h2>{it.onboarding.installTitle}<IconShare aria-hidden="true" /></h2>
            <p>{it.onboarding.installText}</p>
          </section>
        ) : null}
        {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
        <StepButtons onBack={onBack} onNext={() => void finish()} label={it.onboarding.finish} />
      </div>
    </>
  );
}
