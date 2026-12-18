// Schema IndexedDB (docs/03-modello-dati.md). Ogni modifica futura = nuova version(n) con upgrade():
// non modificare mai una versione già rilasciata.
import Dexie, { type EntityTable } from 'dexie';
import { DEFAULT_MONTHLY_ITEMS } from '../domain/pots';
import { repairClosedEnd, repairEarlyStart } from '../domain/periods';
import { symbolFor } from '../domain/symbols';
import { envelopeInUse } from '../domain/settings';
import type {
  Bill, Envelope, Goal, Loan, Period, Person, Pot, PotEvent, Reconciliation, Recurring, Settings, Transaction,
} from '../domain/types';

export const SCHEMA_VERSION = 7;

export type FinanzeDB = Dexie & {
  settings: EntityTable<Settings, 'id'>;
  envelopes: EntityTable<Envelope, 'id'>;
  periods: EntityTable<Period, 'id'>;
  transactions: EntityTable<Transaction, 'id'>;
  recurring: EntityTable<Recurring, 'id'>;
  people: EntityTable<Person, 'id'>;
  loans: EntityTable<Loan, 'id'>;
  pots: EntityTable<Pot, 'id'>;
  reconciliations: EntityTable<Reconciliation, 'id'>;
  bills: EntityTable<Bill, 'id'>;
  goals: EntityTable<Goal, 'id'>;
  potEvents: EntityTable<PotEvent, 'id'>;
};

export function openDatabase(name: string): FinanzeDB {
  const db = new Dexie(name) as FinanzeDB;
  db.version(1).stores({
    settings: 'id',
    envelopes: 'id, order',
    periods: 'id, closedAt',
    transactions: 'id, periodId, date, envelopeId, type, personId, [recurringId+periodId]',
    recurring: 'id',
    people: 'id',
    loans: 'id, personId, closedAt, date',
    pots: 'id',
    reconciliations: 'id, date',
  });
  // v2 (M6 · debiti, M6b · bollette): prestiti nei due sensi, bollette, salvadanaio Bollette.
  db.version(2)
    .stores({
      loans: 'id, personId, closedAt, date, direction',
      transactions: 'id, periodId, date, envelopeId, type, personId, billId, [recurringId+periodId]',
      bills: 'id, order',
    })
    .upgrade(async (tx) => {
      await tx.table('loans').toCollection().modify((l: Partial<Loan>) => {
        l.direction ??= 'lent';
        l.offsets ??= null;
      });
      await tx.table('transactions').toCollection().modify((t: Partial<Transaction>) => {
        t.billId ??= null;
      });
      await tx.table('periods').toCollection().modify((p: Partial<Period>) => {
        p.billsQuota ??= 0;
      });
      const pots = tx.table('pots');
      if (!(await pots.get('bills'))) await pots.add({ id: 'bills', name: 'Bollette', balance: 0 });
    });
  // v3: voci fisse dell'inizio del mese (Viaggi, Regali, Affitto…) al posto delle quote Viaggi/Regali;
  // tutte le bollette, anche le mensili, si accantonano nella Pocket Bollette. Nessun indice nuovo.
  db.version(3)
    .stores({})
    .upgrade(async (tx) => {
      await tx.table('settings').toCollection().modify((s: Record<string, unknown>) => {
        Object.assign(s, migrateSettingsV3(s));
        delete s.giftsQuota;
        delete s.lastTravelQuota;
      });
      await tx.table('periods').toCollection().modify((p: Record<string, unknown>) => Object.assign(p, migratePeriodV3(p)));
      await tx.table('periods').toCollection().modify((p: Record<string, unknown>) => {
        delete p.travelQuota;
        delete p.giftsQuota;
      });
      await tx.table('bills').toCollection().modify((b: Record<string, unknown>) => {
        delete b.envelopeId;
      });
    });
  // v4: Casa & Servizi diventa una busta da spendere (le bollette passano dalla Pocket Bollette). Nessun indice nuovo.
  db.version(4)
    .stores({})
    .upgrade(async (tx) => {
      await tx.table('envelopes').toCollection().modify((e: Record<string, unknown>) => Object.assign(e, migrateEnvelopeV4(e)));
    });
  // v5 (redesign v2): simbolo su buste, salvadanai e voci fisse, con i predefiniti per nome.
  db.version(5)
    .stores({})
    .upgrade(async (tx) => {
      await tx.table('envelopes').toCollection().modify((e: Record<string, unknown>) => Object.assign(e, withSymbol(e)));
      await tx.table('pots').toCollection().modify((p: Record<string, unknown>) => Object.assign(p, withSymbol(p)));
      await tx.table('settings').toCollection().modify((s: Record<string, unknown>) => Object.assign(s, migrateSettingsV5(s)));
    });
  // v6 (R16 · Spese fisse): bollette e abbonamenti nella stessa Pocket, che si chiama "Spese fisse";
  // la busta degli abbonamenti non serve più (a mese aperto resta: si toglie da Imposta).
  db.version(6)
    .stores({})
    .upgrade(async (tx) => {
      await tx.table('pots').toCollection().modify((p: Record<string, unknown>) => {
        if (p.id === 'bills' && p.name === 'Bollette') p.name = 'Spese fisse';
      });
      const periods = (await tx.table('periods').toArray()) as Period[];
      if (periods.some((p) => p.closedAt === null)) return;
      const recurring = (await tx.table('recurring').toArray()) as { envelopeId: string }[];
      const ids = new Set(recurring.map((r) => r.envelopeId));
      const txs = (await tx.table('transactions').toArray()) as Transaction[];
      for (const e of (await tx.table('envelopes').toArray()) as { id: string; kind: string; archived: boolean }[]) {
        if (e.kind !== 'committed' || !ids.has(e.id) || e.archived) continue;
        if (envelopeInUse(e.id, periods, txs, [])) await tx.table('envelopes').update(e.id, { archived: true });
        else await tx.table('envelopes').delete(e.id);
        await tx.table('settings').toCollection().modify((st: Record<string, unknown>) => {
          if (st.lastEnvelopeId === e.id) st.lastEnvelopeId = null;
        });
      }
    });
  // v7 (R27 · Obiettivi): parti dei Risparmi prenotate per una cosa da comprare entro un mese.
  db.version(7).stores({ goals: 'id, doneAt' });
  // v8 (R30 · Pocket): movimenti delle Pocket (Metti / Prendi / Correggi / inizio mese).
  db.version(8).stores({ potEvents: 'id, potId, date' });
  // v9 (R2 · stipendio in anticipo): il periodo aperto iniziato prima del 27 parte dal giorno vero.
  db.version(9)
    .stores({})
    .upgrade(async (tx) => {
      const periods = (await tx.table('periods').toArray()) as Period[];
      const txs = (await tx.table('transactions').toArray()) as Transaction[];
      const fix = repairEarlyStart(periods, txs);
      if (!fix) return;
      await tx.table('periods').bulkPut(fix.periods);
      for (const id of fix.moveTxIds) await tx.table('transactions').update(id, { periodId: fix.periods[0]!.id });
    });
  // v10 (R2): il mese chiuso in anticipo arriva fino ai movimenti scritti il giorno dello stipendio.
  db.version(10)
    .stores({})
    .upgrade(async (tx) => {
      const periods = (await tx.table('periods').toArray()) as Period[];
      const txs = (await tx.table('transactions').toArray()) as Transaction[];
      const fix = repairClosedEnd(periods, txs);
      if (fix) await tx.table('periods').put(fix);
    });
  return db;
}

/** v4 → v5: assegna il simbolo predefinito (per nome) a chi non ce l'ha. */
export function withSymbol(x: Record<string, unknown>): Record<string, unknown> {
  if (typeof x.icon === 'string' && x.icon) return x;
  return { ...x, icon: symbolFor({ name: String(x.name ?? '') }) };
}

export function migrateSettingsV5(s: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(s.monthlyItems)) return s;
  return { ...s, monthlyItems: (s.monthlyItems as Record<string, unknown>[]).map(withSymbol) };
}

/** v3 → v4: la busta Casa & Servizi, se ancora impegnata, diventa da spendere (usato anche dall'import dei backup). */
export function migrateEnvelopeV4(e: Record<string, unknown>): Record<string, unknown> {
  const isCasa = e.shortName === 'Casa' || e.name === 'Casa & Servizi';
  return isCasa && e.kind === 'committed' ? { ...e, kind: 'spendable' } : e;
}

/** v2 → v3: le quote Viaggi e Regali diventano voci fisse (usato anche dall'import dei backup). */
export function migrateSettingsV3(s: Record<string, unknown>): Record<string, unknown> {
  if (Array.isArray(s.monthlyItems)) return s;
  const amount = (v: unknown, d: number) => (typeof v === 'number' && Number.isInteger(v) ? v : d);
  const [travel, gifts] = DEFAULT_MONTHLY_ITEMS;
  const { giftsQuota, lastTravelQuota, ...rest } = s;
  return {
    ...rest,
    monthlyItems: [
      { ...travel!, amount: amount(lastTravelQuota, travel!.amount) },
      { ...gifts!, amount: amount(giftsQuota, gifts!.amount) },
    ],
  };
}

export function migratePeriodV3(p: Record<string, unknown>): Record<string, unknown> {
  if (p.quotas && typeof p.quotas === 'object') return p;
  const { travelQuota, giftsQuota, ...rest } = p;
  return { ...rest, quotas: { travel: Number(travelQuota ?? 0), gifts: Number(giftsQuota ?? 0) } };
}

/** Tutte le tabelle, per transazioni che le toccano tutte (seed, demo, backup). */
export function allTables(db: FinanzeDB) {
  return [db.settings, db.envelopes, db.periods, db.transactions, db.recurring, db.people, db.loans, db.pots, db.reconciliations, db.bills, db.goals, db.potEvents];
}
