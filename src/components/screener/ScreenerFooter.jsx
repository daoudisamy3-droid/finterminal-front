import { formatDateShort } from '../../utils/date';

const SOURCE_LABELS = {
  financedatabase: 'FinanceDatabase',
};

// Le back renvoie `github_commit` quand snapshot_date est la date du dernier
// commit du dataset amont, et une autre valeur quand il a dû se rabattre sur
// la date d'exécution de l'ingestion. Le second cas doit se voir.
const COMMIT_SOURCE = 'github_commit';

export default function ScreenerFooter({ source, snapshotDate, snapshotDateSource }) {
  if (!source && !snapshotDate) return null;

  const isRunDate = snapshotDateSource && snapshotDateSource !== COMMIT_SOURCE;

  return (
    <p className="text-xxs text-text-tertiary">
      Source : {SOURCE_LABELS[source] ?? source ?? '—'} · Univers arrêté au{' '}
      {formatDateShort(snapshotDate)}
      {isRunDate && ' (date d’ingestion, la date du dataset amont n’a pas pu être lue)'}
      . Classification sectorielle approximative, fournie à titre de découverte.
    </p>
  );
}
