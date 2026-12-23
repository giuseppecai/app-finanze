import { useSettings } from '../../app/data';
import { PageHeader } from '../../components/PageHeader';
import { today } from '../../domain/clock';
import { localISODate } from '../../domain/dates';
import { daysAgo } from '../../domain/movements';
import { it } from '../../i18n/it';
import { BackupGroup } from './DataSection';

/** Backup (da Imposta e dal promemoria in Home): esporta e importa, a tutto schermo. */
export function BackupPage() {
  const settings = useSettings();
  if (!settings) return null;
  const last = settings.lastBackupAt;
  return (
    <>
      <PageHeader
        full
        title={last ? it.backupPage.last : it.backupPage.none}
        accent={last ? `${it.relativeDays(daysAgo(localISODate(new Date(last)), today()))}.` : it.backupPage.noneAccent}
        chip={{ text: it.backupPage.chip }}
      />
      <BackupGroup />
    </>
  );
}
