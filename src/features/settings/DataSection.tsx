import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { announce } from '../../components/Toast';
import { DestinationPicker } from '../../components/DestinationPicker';
import { AmountField } from '../../components/AmountField';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfirmPanel } from '../../components/ConfirmPanel';
import { IconTrash, IconChevronRight } from '../../components/icons';
import { BackupError, backupFileName, buildBackup, parseBackup } from '../../db/backup';
import { db } from '../../db/database';
import { readAll, replaceAll } from '../../db/dataset';
import { checkGoalsToSplit, addPot, newId, removePot, renamePot, saveMonthlyItem, setPotBalances, updateSettings, setPotIcon } from '../../db/repositories';
import { nowISO, today } from '../../domain/clock';
import { formatShortDate, localISODate } from '../../domain/dates';
import { formatEuro, parseEuro } from '../../domain/money';
import { daysAgo } from '../../domain/movements';
import { DEFAULT_DESTINATION, FIXED_POTS, UNASSIGNED, type DestinationOption, type FundsDestination } from '../../domain/settings';
import type { Cents, Settings } from '../../domain/types';
import { it } from '../../i18n/it';
import { Tile } from '../../components/Symbol';
import { SymbolPicker, TileEdit } from '../../components/SymbolPicker';
import { suggestSymbol } from '../../domain/symbols';

export function NewPotForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('0');
  const [monthly, setMonthly] = useState('');
  const [manualIcon, setManualIcon] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const icon = manualIcon ?? suggestSymbol(name);
  const [error, setError] = useState<string | null>(null);
  const cents = parseEuro(value);
  const monthlyCents = monthly.trim() === '' ? 0 : parseEuro(monthly);
  const valid = name.trim() !== '' && cents !== null && monthlyCents !== null;

  async function save() {
    if (!valid || cents === null || monthlyCents === null) {
      setError(it.settings.invalid);
      return;
    }
    try {
      if (monthlyCents > 0) {
        // Con un giroconto mensile diventa anche una voce fissa dell'inizio del mese (stesso id).
        const id = newId();
        await saveMonthlyItem(db, { id, name, kind: 'pot', amount: monthlyCents, archived: false, icon });
        if (cents !== 0) await setPotBalances(db, { [id]: cents });
      } else {
        await addPot(db, name, cents, icon);
      }
      onDone();
    } catch (e) {
      console.error(e);
      setError(it.settings.error);
    }
  }

  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="new-envelope__name">
        <TileEdit symbol={icon} onClick={() => setPicking(true)} />
        <div className="entry__section">
          <label htmlFor="pot-name" className="entry__label">{it.settings.potName}</label>
          <input id="pot-name" className="text-input" value={name} placeholder={it.settings.potNamePlaceholder} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <SymbolPicker open={picking} name={name.trim()} current={icon} suggested={suggestSymbol(name)} onPick={setManualIcon} onClose={() => setPicking(false)} />
      <AmountField id="pot-balance" label={it.settings.potBalance} value={value} onChange={setValue} invalid={value !== '' && cents === null} />
      <AmountField id="pot-monthly" label={it.settings.potMonthly} value={monthly} placeholder="0" onChange={setMonthly} invalid={monthlyCents === null} />
      <p className="muted-note">{it.settings.potBalanceHint}</p>
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={!valid}>{it.settings.addPot}</button>
    </form>
  );
}

type PotEditProps = {
  pot: { id: string; name: string; balance: Cents; icon: string };
  destinations: DestinationOption[];
  balances: Record<string, Cents>;
  onDone: () => void;
};

/** Nome e simbolo di una Pocket, o toglierla (Risparmi e Spese fisse restano). Il saldo si cambia con Correggi. */
export function PotEditForm({ pot, destinations, balances, onDone }: PotEditProps) {
  const removable = !FIXED_POTS.includes(pot.id);
  const [dest, setDest] = useState<FundsDestination>(DEFAULT_DESTINATION);
  const [name, setName] = useState(pot.name);
  const [icon, setIcon] = useState(pot.icon);
  const [picking, setPicking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = name.trim() !== '';
  const destName = destinations.find((d) => d.value === dest)?.name ?? '';

  async function save() {
    if (!valid) return;
    try {
      if (removable && name.trim() !== pot.name) await renamePot(db, pot.id, name);
      if (icon !== pot.icon) await setPotIcon(db, pot.id, icon);
      onDone();
    } catch (e) {
      console.error(e);
      setError(it.settings.error);
    }
  }

  async function remove() {
    try {
      await removePot(db, pot.id, dest);
      onDone();
      announce(it.settings.potRemoved(pot.name, pot.balance !== 0 ? formatEuro(pot.balance) : null, dest === UNASSIGNED ? it.funds.unassignedName : destName));
    } catch (e) {
      console.error(e);
      setConfirming(false);
      setError(it.settings.error);
    }
  }

  if (confirming) {
    return (
      <ConfirmPanel
        message={it.settings.removePotConfirm(pot.name)}
        confirmLabel={pot.balance !== 0 ? it.funds.removeAndMove('Togli', formatEuro(pot.balance), destName) : it.settings.removePot}
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(false)}
      >
        {pot.balance !== 0 ? <DestinationPicker amount={pot.balance} options={destinations} balances={balances} value={dest} onChange={setDest} /> : null}
      </ConfirmPanel>
    );
  }

  return (
    <form className="recurring-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="new-envelope__name">
        <TileEdit symbol={icon} onClick={() => setPicking(true)} />
        {removable ? (
          <div className="entry__section">
            <label htmlFor="pot-rename" className="entry__label">{it.settings.potName}</label>
            <input id="pot-rename" className="text-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        ) : <p className="list-row__title">{pot.name}</p>}
        <SymbolPicker open={picking} name={name.trim()} current={icon} onPick={setIcon} onClose={() => setPicking(false)} />
      </div>
      {error ? <p className="outcome outcome--info" role="alert">{error}</p> : null}
      <button type="submit" className="primary-button" disabled={!valid}>{it.settings.saveBalance}</button>
      {removable ? (
        <div className="sheet-actions">
          <button type="button" className="sheet-actions__button sheet-actions__button--danger" onClick={() => setConfirming(true)}><IconTrash />{it.settings.removePot}</button>
        </div>
      ) : null}
    </form>
  );
}

/** Esporta il backup (condivisione di iOS, o scaricamento). `onError` riceve il messaggio, null quando si riparte. */
export function useExportBackup(onError: (message: string | null) => void): () => Promise<void> {
  return async () => {
    onError(null);
    try {
      const exportedAt = nowISO();
      const file = buildBackup(await readAll(db), exportedAt);
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
      const name = backupFileName(exportedAt);
      const asFile = new File([blob], name, { type: 'application/json' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [asFile] })) {
        await nav.share({ files: [asFile], title: name });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      await updateSettings(db, { lastBackupAt: exportedAt, backupSnoozedUntil: null });
    } catch (e) {
      // Condivisione annullata dall'utente: nessun errore da mostrare.
      if (e instanceof DOMException && e.name === 'AbortError') return;
      console.error(e);
      onError(it.settings.exportError);
    }
  };
}

/** Backup: esporta (condivisione iOS) e importa. */
export function BackupGroup({ settings }: { settings: Settings }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [params] = useSearchParams();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<{ backup: ReturnType<typeof parseBackup>; date: string } | null>(null);
  const last = settings.lastBackupAt ?? null;
  const exportBackup = useExportBackup(setMessage);

  // Dal promemoria in Home: porta direttamente qui.
  useEffect(() => {
    if (params.get('backup') === '1') sectionRef.current?.scrollIntoView({ block: 'center' });
  }, [params]);

  async function importBackup(file: File) {
    setMessage(null);
    try {
      const backup = parseBackup(await file.text());
      const date = backup.exportedAt ? formatShortDate(localISODate(new Date(backup.exportedAt))) : '?';
      setPending({ backup, date });
    } catch (e) {
      console.error(e);
      setMessage(e instanceof BackupError ? e.message : it.settings.invalid);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function confirmImport() {
    if (!pending) return;
    try {
      await replaceAll(db, pending.backup.data);
      await checkGoalsToSplit(db); // backup di prima di R34
      setMessage(it.settings.imported);
    } catch (e) {
      console.error(e);
      setMessage(it.settings.invalid);
    } finally {
      setPending(null);
    }
  }

  return (
    <section ref={sectionRef} id="backup" className="sec" aria-labelledby="backup-title">
      <div className="sec-head"><h2 id="backup-title">{it.settings.backup}</h2></div>
      <ul className="card list-card list">
        <li>
          <button type="button" className="list-row list-row--button" onClick={() => void exportBackup()}>
            <Tile symbol="download" />
            <span className="list-row__text">
              <span className="list-row__title">{it.settings.export}</span>
              <span className="list-row__detail">
                {last ? it.settings.lastBackup(it.relativeDays(daysAgo(localISODate(new Date(last)), today()))) : it.settings.neverBackup}
              </span>
            </span>
            <IconChevronRight className="list-row__chevron" />
          </button>
        </li>
        <li>
          <label className="list-row list-row--button">
            <Tile symbol="upload" />
            <span className="list-row__text">
              <span className="list-row__title">{it.settings.import}</span>
              <span className="list-row__detail">{it.settings.importDetail}</span>
            </span>
            <IconChevronRight className="list-row__chevron" />
            <input
              ref={fileRef}
              className="file-input"
              type="file"
              accept="application/json,.json"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void importBackup(f); }}
            />
          </label>
        </li>
      </ul>
      <p className="group__footer">{it.settings.backupHint}</p>
      {message ? <p className="group__message" role="status">{message}</p> : null}
      <BottomSheet open={pending !== null} onClose={() => setPending(null)} title={it.settings.import}>
        {pending ? (
          <ConfirmPanel
            message={it.settings.importConfirm(pending.date)}
            confirmLabel={it.settings.importAction}
            onConfirm={() => void confirmImport()}
            onCancel={() => setPending(null)}
          />
        ) : null}
      </BottomSheet>
    </section>
  );
}
