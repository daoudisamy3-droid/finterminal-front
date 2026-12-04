import { ExternalLink } from 'lucide-react';
import { RiskCard } from '../risk/RiskCard';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { useTickerFilingAlerts } from '../../hooks/useTickerFilingAlerts';

const SOURCE = 'SEC EDGAR — index `submissions`';

/**
 * Les deux troncatures, chacune dans son propre encadré.
 *
 * Elles ne se confondent jamais : « le plafond d'affichage a mordu » et
 * « l'index ne remonte pas assez loin » n'ont ni la même cause ni le même
 * remède. La première se lève en montant la limite ; la seconde ne se lève
 * pas du tout depuis cet écran.
 */
export function TruncationNotices({ view }) {
  if (!view.truncations || view.truncations.length === 0) return null;
  return (
    <div className="space-y-2">
      {view.truncations.map((t) => (
        <p
          key={t.kind}
          className="text-xs text-text-secondary border border-border rounded-card bg-bg-hover px-3 py-2 leading-relaxed"
        >
          {t.text}
        </p>
      ))}
    </div>
  );
}

/**
 * La profondeur réellement examinée, TOUJOURS visible — pas seulement quand
 * quelque chose a été coupé. Chez un gros déposant, l'index ne couvre que 12
 * mois quelle que soit la fenêtre demandée.
 */
export function DepthLine({ view }) {
  if (!view.depthLine) return null;
  const c = view.coverage;
  return (
    <p className="text-xxs text-text-tertiary leading-relaxed">
      {view.depthLine}{' '}
      {c && (
        <>
          {formatNumber(c.filingsScanned ?? 0, 0)} dépôts parcourus, dont{' '}
          {formatNumber(c.eightKScanned ?? 0, 0)} formulaires 8-K
          {c.eightKWithoutItems ? ` (${c.eightKWithoutItems} sans liste d’items publiée)` : ''}.{' '}
          {c.indexSource ? `Source : ${c.indexSource}.` : ''}
        </>
      )}
    </p>
  );
}

function AlertRow({ alert }) {
  return (
    <li className="py-2 flex items-start gap-3 border-b border-border last:border-b-0">
      <span className="font-mono font-tabular text-xs text-text-secondary shrink-0 w-[72px]">
        {formatDateShort(alert.filedDate)}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-xs text-text-primary">{alert.label}</span>
        <span className="block text-xxs text-text-tertiary font-mono">
          {alert.form}
          {alert.item ? ` · item ${alert.item}` : ''}
          {alert.reportDate && alert.reportDate !== alert.filedDate
            ? ` · fait daté du ${formatDateShort(alert.reportDate)}`
            : ''}
          {alert.accession ? ` · ${alert.accession}` : ''}
        </span>
      </span>
      {alert.url && (
        <a
          href={alert.url}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 inline-flex items-center gap-1 text-xxs text-text-tertiary hover:text-text-primary"
          title="Page d’index du dépôt sur EDGAR"
        >
          EDGAR <ExternalLink size={10} />
        </a>
      )}
    </li>
  );
}

/**
 * Détail complet, dans l'onglet News & Filings — à côté de l'index des dépôts,
 * parce que les deux lisent le MÊME fichier `submissions` et répondent à deux
 * questions différentes dessus.
 */
export default function FilingAlertsPane({ symbol, months = 24, limit = 200 }) {
  const { data: view, isLoading, isError } = useTickerFilingAlerts(symbol, { months, limit });

  if (isLoading) return <LoadingSkeleton className="h-72" />;

  if (view?.state === 'unavailable') {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text-primary">Alertes de dépôt</h3>
        <DataUnavailable reason={view.reason} />
        {view.detail && (
          <p className="text-xxs text-text-tertiary">Réponse du serveur : « {view.detail} »</p>
        )}
      </div>
    );
  }

  if (isError || !view || view.state === 'error') {
    return (
      <DataUnavailable reason="Les alertes de dépôt n’ont pas pu être chargées (SEC ou serveur injoignable). Réessaie plus tard." />
    );
  }

  const w = view.window;

  return (
    <div className="space-y-4">
      <RiskCard
        title="Alertes de dépôt"
        subtitle={
          w
            ? `Fenêtre demandée du ${formatDateShort(w.from)} au ${formatDateShort(w.to)} · ${formatNumber(
                w.alertsServed,
                0
              )} alerte(s) affichée(s)`
            : undefined
        }
        source={SOURCE}
        footer={
          <>
            {/* Phrase du back rendue telle quelle. */}
            {view.disclaimer && <p>{view.disclaimer}</p>}
            {view.excludedItems.length > 0 && (
              <p>
                Items 8-K volontairement hors périmètre :{' '}
                {view.excludedItems.map((e) => e.item).join(', ')}. Un périmètre fermé qui ne dit pas
                ce qu’il ferme se lirait comme une absence d’événement.
              </p>
            )}
          </>
        }
      >
        <div className="space-y-3">
          <DepthLine view={view} />
          <TruncationNotices view={view} />

          {/* Les types dans l'ordre servi par le back, y compris ceux à
              zéro : le périmètre se lit en entier. */}
          <div className="flex flex-wrap gap-1.5">
            {view.byType.map((t) => (
              <span
                key={t.type}
                className={`text-xxs rounded-badge border px-2 py-0.5 ${
                  t.count > 0
                    ? 'border-border text-text-primary bg-bg-hover'
                    : 'border-border text-text-tertiary'
                }`}
                title={`${t.label ?? ''}${t.matchedOn ? ` — repéré sur ${t.matchedOn}` : ''}`}
              >
                {t.shortLabel ?? t.label}{' '}
                <span className="font-mono font-tabular">{formatNumber(t.count, 0)}</span>
              </span>
            ))}
          </div>

          {view.empty ? (
            <p className="text-xs text-text-secondary border border-dashed border-border rounded-card px-3 py-3 leading-relaxed">
              Aucun dépôt des {view.definitions.length} formes suivies sur la profondeur examinée. Ce
              n’est pas la même chose que « rien à signaler » : le périmètre est fermé à{' '}
              {view.definitions.length} types, l’index n’a été lu que sur la profondeur indiquée
              ci-dessus, et un émetteur peut n’avoir déposé aucune de ces formes — un déposant
              étranger publie des 6-K, qui ne portent pas de liste d’items.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {view.byDate.map((a) => (
                <AlertRow key={`${a.accession}-${a.type}-${a.item ?? ''}`} alert={a} />
              ))}
            </ul>
          )}
        </div>
      </RiskCard>

      <RiskCard title={`Les ${view.definitions.length} types suivis`} source={SOURCE}>
        <ul className="divide-y divide-border">
          {view.definitions.map((def) => (
            <li key={def.type} className="py-2">
              <div className="text-xs text-text-primary">{def.label}</div>
              <div className="text-xxs text-text-tertiary">
                {def.matchedOn ? `Repéré sur : ${def.matchedOn}. ` : ''}
                {def.reference}
              </div>
            </li>
          ))}
        </ul>
      </RiskCard>
    </div>
  );
}
