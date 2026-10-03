import { formatDateShort } from '../../utils/date';
import { snapshotSteps, snapshotSourceNote } from '../../utils/discovery';

const SOURCE_LABELS = {
  financedatabase: 'FinanceDatabase',
};

/**
 * La fraîcheur du screener — SIX dates, jamais fondues en une.
 *
 * Deux dates existaient (l'univers et les ratios XBRL) ; le chantier de
 * découverte en ajoute QUATRE, une par étape d'ingestion :
 *
 *   cours et capitalisations     une passe par jour de marché
 *   scores de qualité            recalculés à chaque lecture de l'archive
 *   classement SIC               trois trimestres de Financial Statement Data Sets
 *   achats d'initiés             un jeu TRIMESTRIEL de la SEC
 *
 * Les fondre ferait passer un jeu d'initiés vieux d'un trimestre pour aussi
 * frais que le cours du jour. C'est exactement la faute que
 * `metrics_snapshot_date` a déjà été créée pour éviter, un cran au-dessus —
 * et l'écart mesuré le 2026-09-18 était de 31 jours entre l'univers
 * (2026-09-06), les ratios (2026-08-18) et les quatre étapes de découverte
 * (2026-09-18).
 *
 * Attention : la date d'ingestion des initiés (2026-09-18) n'est PAS la
 * fenêtre du jeu (janvier-mars 2026). Les deux sont servies séparément par le
 * back, et la fenêtre est portée par la vue dédiée — un ingest du jour sur un
 * jeu vieux d'un trimestre resterait vieux d'un trimestre.
 */
export default function ScreenerFooter({
  source,
  snapshotDate,
  snapshotDateSource,
  metricsSnapshotDate,
  payload,
}) {
  if (!source && !snapshotDate) return null;

  // La logique (quelle valeur est un échec, quel libellé pour les autres)
  // vit dans `utils/discovery.js` — voir `snapshotSourceNote` pour le
  // commentaire sur pourquoi on teste l'égalité à l'échec et jamais
  // l'inégalité au chemin heureux.
  const sourceNote = snapshotSourceNote(snapshotDateSource);
  const steps = snapshotSteps(payload);

  return (
    <div className="space-y-1.5">
      <p className="text-xxs text-text-tertiary">
        Source : {SOURCE_LABELS[source] ?? source ?? '—'} · Univers arrêté au{' '}
        {formatDateShort(snapshotDate)}
        {sourceNote}
        . Classification sectorielle approximative, fournie à titre de découverte.
        {metricsSnapshotDate && (
          <>
            {' '}
            Ratios financiers calculés depuis les dépôts XBRL de la SEC, arrêtés
            au {formatDateShort(metricsSnapshotDate)}.
          </>
        )}
      </p>

      {steps.length > 0 && (
        <div className="border-t border-border pt-1.5">
          <p className="text-xxs text-text-tertiary mb-1">
            Données de découverte — une date par étape d’ingestion, parce
            qu’elles ne bougent pas à la même vitesse :
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {steps.map((step) => (
              <li key={step.key} className="text-xxs text-text-disabled">
                <span className="text-text-tertiary">{step.label}</span>{' '}
                <span className="font-mono font-tabular" title={step.note}>
                  {formatDateShort(step.date)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
