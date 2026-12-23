import { it } from '../../i18n/it';

/** nome del mese dall'id del periodo ("2026-11" → "novembre") */
export const monthName = (id: string) => it.months.long[Number(id.slice(5, 7)) - 1] ?? id;
/** "Nov" */
export const monthShort = (id: string) => {
  const s = it.months.short[Number(id.slice(5, 7)) - 1] ?? id;
  return s.charAt(0).toUpperCase() + s.slice(1);
};
