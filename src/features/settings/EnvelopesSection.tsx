import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfirmPanel } from '../../components/ConfirmPanel';
import { DestinationPicker } from '../../components/DestinationPicker';
import { IconCompare, IconSparkles } from '../../components/icons';
import { PageHeader } from '../../components/PageHeader';
import { SegmentedControl } from '../../components/SegmentedControl';
import { Stepper } from '../../components/Stepper';
import { SymbolPicker, TileEdit } from '../../components/SymbolPicker';
import { db } from '../../db/database';
import { newId, saveEnvelopes, setEnvelopeColor } from '../../db/repositories';
import { colorVars, envelopeColors } from '../../domain/envelopeColor';
import { formatEuro } from '../../domain/money';
import {
  allocationAfterRemoval, DEFAULT_DESTINATION, planCapsChange, recurringOnEnvelope, UNASSIGNED,
  type CapsChange, type DestinationOption, type FundsDestination,
} from '../../domain/settings';
import { averageSpending } from '../../domain/stats';
import { suggestSymbol, symbolFor } from '../../domain/symbols';
import type { Cents, Envelope, EnvelopeKind, Period, Recurring, Transaction } from '../../domain/types';
import { it } from '../../i18n/it';
import { EnvelopeEditor } from './EnvelopeEditor';

type NewEnvelope = { id: string; name: string; shortName: string; kind: EnvelopeKind; cap: Cents; icon: string; color?: string };

type EnvelopesProps = {
  envelopes: Envelope[];
  periods: Parameters<typeof averageSpending>[1];
  current: Period | null;
  txs: Transaction[];
  recurring: Recurring[];
  destinations: DestinationOption[];
  balances: Record<string, Cents>;
  message: string | null;
  setMessage: (m: string | null) => void;
  /** in alto a destra: il giorno dello stipendio */
  extra: ReactNode;
  /** le altre card della pagina */
  children: ReactNode;
};

/**
 * Buste di Imposta: il totale nel titolo, la striscia con i colori e l'elenco. Tocchi una busta e si apre lì.
 * Stime, buste nuove e tolte si salvano insieme dalla barra (spostano soldi); il colore si salva subito.
 */
export function EnvelopesSection({ envelopes, periods, current, txs, recurring, destinations, balances, message, setMessage, extra, children }: EnvelopesProps) {
  const active = envelopes.filter((e) => !e.archived);
  const initial = () => Object.fromEntries(active.map((e) => [e.id, e.cap]));
  const [caps, setCaps] = useState<Record<string, Cents>>(initial);
  const [added, setAdded] = useState<NewEnvelope[]>([]);
  const [icons, setIcons] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [removedDest, setRemovedDest] = useState<Record<string, FundsDestination>>({});
  const [open, setOpen] = useState<string | null>(null);
  /** busta da togliere che libera soldi: si chiede dove vanno */
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeTo, setRemoveTo] = useState<FundsDestination>(DEFAULT_DESTINATION);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  // Tetti abbassati a mese aperto: prima di salvare si chiede dove vanno i soldi liberati.
  const [askFreed, setAskFreed] = useState(false);
  const [freedTo, setFreedTo] = useState<FundsDestination>(DEFAULT_DESTINATION);
  // Colore di ogni busta, anche delle nuove non ancora salvate
  const colors = envelopeColors([...active, ...added.map((a, i) => ({ ...a, order: 10_000 + i }))]);
  // Da Storico: "Alza a € 60" apre qui la busta con € 60 già scritto, da salvare.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const id = params.get('busta');
    const cap = Number(params.get('tetto'));
    const e = id ? active.find((x) => x.id === id) : undefined;
    if (!e || !Number.isInteger(cap) || cap <= 0) return;
    setCaps((c) => ({ ...c, [e.id]: cap }));
    setOpen(e.id);
    requestAnimationFrame(() => document.getElementById(`busta-${e.id}`)?.scrollIntoView({ block: 'center' }));
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const changedCaps = Object.fromEntries(Object.entries(caps).filter(([id, c]) => !removed.includes(id) && envelopes.find((e) => e.id === id)?.cap !== c));
  const changedIcons = Object.fromEntries(Object.entries(icons).filter(([id, icon]) => envelopes.find((e) => e.id === id) && symbolFor(envelopes.find((e) => e.id === id)!) !== icon));
  const dirty = Object.keys(changedCaps).length > 0 || added.length > 0 || removed.length > 0 || Object.keys(changedIcons).length > 0;
  const keptCaps = Object.fromEntries(Object.entries(caps).filter(([id]) => !removed.includes(id)));
  const allCaps = { ...keptCaps, ...Object.fromEntries(added.map((a) => [a.id, a.cap])) };
  const removedPlan = Object.fromEntries(removed.map((id) => [id, current ? allocationAfterRemoval(id, current, txs) : null]));
  const preview = planCapsChange([...envelopes, ...added.map((a) => ({ ...a, order: 0, archived: false }))], allCaps, current, removedPlan, removedDest);
  const destName = (d: FundsDestination) => destinations.find((x) => x.value === d)?.name ?? '';
  /** residuo che una busta libera se la togli adesso (0 senza mese aperto) */
  const freedBy = (id: string) => (current ? (current.allocations[id] ?? 0) - (allocationAfterRemoval(id, current, txs) ?? 0) : 0);
  const transferText = (c: CapsChange, done: boolean) => [
    c.transfer
      ? c.transfer.to === 'budget'
        ? (done ? it.settings.transferUp : it.settings.previewUp)(formatEuro(c.transfer.amount))
        : (done ? it.settings.transferDown : it.settings.previewDown)(formatEuro(c.transfer.amount))
      : null,
    ...c.moves.map((m) => (m.to === UNASSIGNED
      ? (done ? it.settings.keptUnassigned(formatEuro(m.amount)) : null)
      : it.funds.move(formatEuro(m.amount), destName(m.to)))),
  ].filter(Boolean).join(' ');
  /** soldi che si liberano abbassando i tetti (al netto di quelli alzati e delle buste tolte): si sceglie dove vanno */
  const freed = preview.capsFreed;
  const total = Object.values(allCaps).reduce((s, v) => s + v, 0);
  const before = active.reduce((s, e) => s + e.cap, 0);
  const diff = total - before;

  const averages = useMemo(
    () => Object.fromEntries(active.map((e) => [e.id, averageSpending({ id: e.id, cap: caps[e.id] ?? e.cap }, periods)])),
    [active, caps, periods],
  );

  function requestSave() {
    if (freed > 0) {
      setFreedTo(DEFAULT_DESTINATION);
      setAskFreed(true);
    } else void save(DEFAULT_DESTINATION);
  }

  async function save(freedDest: FundsDestination) {
    setAskFreed(false);
    setSaving(true);
    setMessage(null);
    try {
      const settings = await db.settings.get('settings');
      const change = await saveEnvelopes(db, { caps: changedCaps, added, removed, destinations: removedDest, freedTo: freedDest, icons: changedIcons, periodStartDay: settings?.periodStartDay ?? 27 });
      setMessage(transferText(change, true) || it.settings.saved);
      setAdded([]);
      setRemoved([]);
      setRemovedDest({});
      setIcons({});
    } catch (e) {
      console.error(e);
      setMessage(it.settings.error);
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    setOpen(null);
    setCaps(initial());
    setAdded([]);
    setRemoved([]);
    setRemovedDest({});
    setIcons({});
  }

  function detailFor(id: string, cap: Cents) {
    const original = envelopes.find((x) => x.id === id)?.cap;
    if (original === undefined) return { text: it.settings.newBadge, warn: false };
    const avg = averages[id];
    const parts = [
      avg ? (avg.aboveCap ? it.settings.averageOver(formatEuro(avg.average)) : it.settings.average(formatEuro(avg.average))) : null,
      original !== cap ? it.settings.was(formatEuro(original)) : null,
    ];
    return { text: parts.filter(Boolean).join(', '), warn: avg?.aboveCap ?? false };
  }

  function askRemove(id: string) {
    setOpen(null);
    setMessage(null);
    if (added.some((a) => a.id === id)) setAdded((xs) => xs.filter((x) => x.id !== id));
    else if (freedBy(id) > 0) { setRemoveTo(DEFAULT_DESTINATION); setRemoving(id); }
    else confirmRemove(id, DEFAULT_DESTINATION);
  }

  function confirmRemove(id: string, dest: FundsDestination) {
    setRemoving(null);
    setRemoved((xs) => [...xs, id]);
    setRemovedDest((d) => ({ ...d, [id]: dest }));
  }

  const rows = [
    ...active.filter((e) => !removed.includes(e.id)).map((e) => ({ id: e.id, name: e.name, cap: caps[e.id] ?? e.cap, saved: e.cap, icon: icons[e.id] ?? symbolFor(e) })),
    ...added.map((a) => ({ id: a.id, name: a.name, cap: a.cap, saved: a.cap, icon: a.icon })),
  ];
  const isNew = (id: string) => added.some((a) => a.id === id);
  const patchNew = (id: string, patch: Partial<NewEnvelope>) => setAdded((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  return (
    <>
      <PageHeader muted={it.settings.title} title={it.settings.total(formatEuro(total))} accent={diff > 0 ? it.settings.more(formatEuro(diff)) : diff < 0 ? it.settings.less(formatEuro(-diff)) : it.settings.dividedIn(rows.length)} extra={extra} />
      <div className="stack">
        {total > 0 ? (
          <div className="caps-strip" aria-hidden="true">
            {rows.filter((r) => r.cap > 0).map((r) => <i key={r.id} style={{ flexGrow: r.cap, ...colorVars(colors.get(r.id)) } as CSSProperties} />)}
          </div>
        ) : null}
        <section className="card tight caps" aria-labelledby="envelopes-title">
          <div className="card-head"><h2 id="envelopes-title">{it.settings.envelopesTitle}</h2><span>{it.settings.tapHint}</span></div>
          {message ? <p className="caps__message" role="status">{message}</p> : null}
          <ul>
            {rows.map((r) => {
              const detail = detailFor(r.id, r.cap);
              return (
                <EnvelopeEditor
                  key={r.id}
                  row={r}
                  detail={detail.text}
                  warn={detail.warn}
                  color={colors.get(r.id)!}
                  open={open === r.id}
                  subscriptions={recurringOnEnvelope(r.id, recurring).length}
                  onToggle={() => { setMessage(null); setOpen(open === r.id ? null : r.id); }}
                  onCap={(cap) => (isNew(r.id) ? patchNew(r.id, { cap }) : setCaps((c) => ({ ...c, [r.id]: cap })))}
                  onIcon={(icon) => (isNew(r.id) ? patchNew(r.id, { icon }) : setIcons((m) => ({ ...m, [r.id]: icon })))}
                  // il colore non tocca i soldi: si salva subito, senza passare dalla barra "Salva"
                  onColor={(color) => (isNew(r.id) ? patchNew(r.id, { color }) : void setEnvelopeColor(db, r.id, color))}
                  onRemove={() => askRemove(r.id)}
                />
              );
            })}
          </ul>
          {removed.length > 0 ? (
            <div className="caps__removed">
              <h3>{it.settings.removedTitle}</h3>
              <ul>
                {removed.map((id) => (
                  <li key={id}>
                    <span><b>{envelopes.find((x) => x.id === id)?.name}</b>{it.settings.removedDetail(freedBy(id) > 0 ? destName(removedDest[id] ?? DEFAULT_DESTINATION) : null)}</span>
                    <button type="button" className="soft-button" onClick={() => { setRemoved((xs) => xs.filter((x) => x !== id)); setRemovedDest(({ [id]: _, ...rest }) => rest); }}>{it.settings.undoRemove}</button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <button type="button" className="soft-button" onClick={() => setAdding(true)}>{it.settings.newEnvelope}</button>
        </section>
        {children}
      </div>

      {dirty ? (
        <div className="save-bar" role="region" aria-label={it.settings.unsaved}>
          <p className="save-bar__text">
            <IconCompare size={18} />
            <span>{freed > 0 ? [it.settings.previewFreed(formatEuro(freed)), transferText({ ...preview, transfer: preview.savingsDelta > freed ? { from: 'budget', to: 'savings', amount: preview.savingsDelta - freed } : null }, false)].filter(Boolean).join(' ') : transferText(preview, false) || it.settings.unsaved}</span>
          </p>
          <div className="save-bar__actions">
            <button type="button" className="save-bar__discard" onClick={discard}>{it.settings.discard}</button>
            <button type="button" className="save-bar__save" disabled={saving} onClick={requestSave}>{it.settings.save}</button>
          </div>
        </div>
      ) : null}

      <BottomSheet open={askFreed} onClose={() => setAskFreed(false)} title={it.settings.freedTitle}>
        {askFreed ? (
          <ConfirmPanel
            danger={false}
            message={it.settings.freedMessage(formatEuro(freed))}
            confirmLabel={freedTo === UNASSIGNED
              ? it.settings.freedKeep(formatEuro(freed))
              : it.funds.removeAndMove('Salva', formatEuro(freed), destName(freedTo))}
            onConfirm={() => void save(freedTo)}
            onCancel={() => setAskFreed(false)}
          >
            <DestinationPicker amount={freed} options={destinations} balances={balances} value={freedTo} onChange={setFreedTo} />
          </ConfirmPanel>
        ) : null}
      </BottomSheet>

      <BottomSheet open={removing !== null} onClose={() => setRemoving(null)} title={it.settings.removeEnvelope}>
        {removing ? (
          <ConfirmPanel
            message={it.settings.removeEnvelopeConfirm(envelopes.find((e) => e.id === removing)?.name ?? '')}
            confirmLabel={it.funds.removeAndMove('Togli', formatEuro(freedBy(removing)), destName(removeTo))}
            onConfirm={() => confirmRemove(removing, removeTo)}
            onCancel={() => setRemoving(null)}
          >
            <DestinationPicker amount={freedBy(removing)} options={destinations} balances={balances} value={removeTo} onChange={setRemoveTo} />
          </ConfirmPanel>
        ) : null}
      </BottomSheet>

      <BottomSheet open={adding} onClose={() => setAdding(false)} title={it.settings.newEnvelope}>
        {adding ? <NewEnvelopeForm onAdd={(e) => { setMessage(null); setAdded((xs) => [...xs, e]); setAdding(false); }} /> : null}
      </BottomSheet>
    </>
  );
}

function NewEnvelopeForm({ onAdd }: { onAdd: (e: NewEnvelope) => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<EnvelopeKind>('spendable');
  const [cap, setCap] = useState<Cents>(5000);
  // Il simbolo si suggerisce dal nome finché non lo scegli a mano: da lì vince la tua scelta.
  const [manualIcon, setManualIcon] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const suggested = suggestSymbol(name);
  const icon = manualIcon ?? suggested;
  const valid = name.trim() !== '';
  return (
    <form
      className="recurring-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onAdd({ id: newId(), name: name.trim(), shortName: name.trim().split(/\s+/)[0] ?? name.trim(), kind, cap, icon });
      }}
    >
      <div className="new-envelope__name">
        <TileEdit symbol={icon} onClick={() => setPicking(true)} />
        <div className="entry__section">
          <label htmlFor="new-envelope-name" className="entry__label">{it.settings.newName}</label>
          <input id="new-envelope-name" className="text-input" value={name} placeholder={it.settings.newNamePlaceholder} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      {!manualIcon && name.trim() !== '' ? <p className="suggest-note"><IconSparkles size={15} />{it.symbols.suggested}</p> : null}
      <div className="entry__section">
        <span className="entry__label">{it.settings.newKind}</span>
        <SegmentedControl
          label={it.settings.newKind}
          options={[
            { value: 'spendable', label: it.settings.kindSpendable },
            { value: 'committed', label: it.settings.kindCommitted },
          ]}
          value={kind}
          onChange={setKind}
        />
      </div>
      <div className="entry__section">
        <span className="entry__label">{it.settings.capPerMonth}</span>
        <Stepper label={it.settings.stepper(name || it.settings.newName)} value={cap} onChange={setCap} />
      </div>
      <button type="submit" className="primary-button" disabled={!valid}>{it.settings.addEnvelope}</button>
      <SymbolPicker open={picking} name={name.trim()} current={icon} suggested={suggested} onPick={setManualIcon} onClose={() => setPicking(false)} />
    </form>
  );
}
