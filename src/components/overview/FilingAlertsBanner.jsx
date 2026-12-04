import { Link } from 'react-router-dom';
import { ExternalLink, FileWarning } from 'lucide-react';
import { LoadingSkeleton } from '../ui';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { useTickerFilingAlerts } from '../../hooks/useTickerFilingAlerts';
import { DepthLine, TruncationNotices } from '../filings/FilingAlertsPane';
import { bannerRows } from '../../utils/filingAlerts';

// Combien d'alertes le bandeau montre avant de renvoyer au détail. Un bandeau
// qui déroulerait quarante lignes ne serait plus un bandeau.
const PREVIEW = 4;

function Rows({ alerts }) {
  return (
    <ul className="divide-y divide-border">
      {alerts.map((a) => (
        <li key={`${a.accession}-${a.type}-${a.item ?? ''}`} className="py-1.5 flex items-start gap-3">
          <span className="font-mono font-tabular text-xxs text-text-secondary shrink-0 w-[68px]">
            {formatDateShort(a.filedDate)}
          </span>
          <span className="flex-1 min-w-0 text-xs text-text-primary">{a.label}</span>
          {a.url && (
            <a
              href={a.url}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 inline-flex items-center gap-1 text-xxs text-text-tertiary hover:text-text-primary"
              title="Page d’index du dépôt sur EDGAR"
            >
              {a.form}
              <ExternalLink size={10} />
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Bandeau d'alertes de dépôt, en Vue d'ensemble.
 *
 * ## L'ORDRE VIENT DU BACK, ET DE NULLE PART AILLEURS
 *
 * `definitions` est servi dans un ordre de lecture fixé à l'avance sur les
 * TYPES d'événement, identique pour tous les émetteurs — « comptes déclarés
 * non utilisables » d'abord. Le dépôt le plus récent, s'il n'est pas dans les
 * premières lignes, est montré à part, sous sa propre mention (`bannerRows`).
 * Le front reprend l'ordre tel quel : il ne pondère rien, ne note rien, et
 * n'ajoute aucun adjectif. Deux émetteurs au même rang ne sont pas comparés,
 * parce qu'il n'y a rien à comparer — un type d'événement n'est pas une
 * mesure.
 *
 * ## POURQUOI CE BANDEAU EST ICI
 *
 * L'appel ne coûte AUCUNE requête SEC de plus côté back : l'index
 * `submissions` est déjà téléchargé et caché 24 h par `/filings`, et le jeu
 * d'alertes est caché 6 h par-dessus. C'est ce qui permet de le monter à
 * l'ouverture de la fiche sans peser sur le premier affichage — le détail
 * complet, lui, vit dans News & Filings.
 *
 * ## UNE FENÊTRE VIDE SE LIT, ELLE NE SE CACHE PAS
 *
 * L'absence d'alerte n'est pas une absence de risque, et le bandeau le dit
 * avec la profondeur réellement examinée. Le masquer ferait exactement le
 * contresens que le back documente.
 */
export default function FilingAlertsBanner({ symbol }) {
  const { data: view, isLoading } = useTickerFilingAlerts(symbol, { months: 24, limit: 200 });

  if (isLoading) return <LoadingSkeleton className="h-20" />;
  // Hors couverture SEC ou appel en échec : rien ici. La Vue d'ensemble n'est
  // pas l'endroit où annoncer qu'une famille EDGAR ne couvre pas un émetteur
  // étranger — l'onglet News & Filings le dit, avec la phrase du serveur.
  if (!view || view.state !== 'content') return null;

  const w = view.window;
  const { preview, latest, rest } = bannerRows(view, PREVIEW);

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <div className="flex items-baseline gap-2 min-w-0">
          <FileWarning size={14} className="text-text-tertiary self-center" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-text-primary">Alertes de dépôt SEC</h3>
          <span className="text-xxs text-text-tertiary">
            {w ? `${formatNumber(w.monthsRequested, 0)} derniers mois demandés` : ''}
          </span>
        </div>
        <Link
          to={`/actions/${symbol}/evenements/alertes`}
          className="text-xxs text-text-tertiary hover:text-text-primary"
        >
          détail dans Événements › Alertes →
        </Link>
      </div>

      <div className="p-4 space-y-3">
        {view.empty ? (
          <p className="text-xs text-text-secondary leading-relaxed">
            Aucun dépôt des {view.definitions.length} formes suivies sur la profondeur examinée. Une
            fenêtre vide n’est pas une fenêtre sûre : le périmètre est fermé à{' '}
            {view.definitions.length} types et l’index n’a été lu que sur la profondeur indiquée
            ci-dessous.
          </p>
        ) : (
          <>
            {/* Types présents, dans l'ordre de lecture servi. */}
            <div className="flex flex-wrap gap-1.5">
              {view.present.map((t) => (
                <span
                  key={t.type}
                  className="text-xxs rounded-badge border border-border bg-bg-hover text-text-primary px-2 py-0.5"
                  title={t.label ?? undefined}
                >
                  {t.shortLabel ?? t.label}{' '}
                  <span className="font-mono font-tabular">{formatNumber(t.count, 0)}</span>
                </span>
              ))}
            </div>

            <Rows alerts={preview} />

            {latest.length > 0 && (
              <div>
                <p className="text-xxs text-text-tertiary">
                  Dépôt le plus récent, hors des lignes ci-dessus
                </p>
                <Rows alerts={latest} />
              </div>
            )}

            {rest > 0 && (
              <p className="text-xxs text-text-tertiary">
                {formatNumber(rest, 0)} autre(s) alerte(s) dans la fenêtre, listées dans Événements
                › Alertes.
              </p>
            )}
          </>
        )}

        <TruncationNotices view={view} />
        <DepthLine view={view} />
      </div>
    </div>
  );
}
