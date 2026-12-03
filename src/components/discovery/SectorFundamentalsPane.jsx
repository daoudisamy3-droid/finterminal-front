import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { formatNumber, formatPercent } from '../../utils/format';
import {
  completenessLabel,
  sectorFundamentalsView,
} from '../../utils/marketDiscovery';
import { useSectorFundamentals } from '../../hooks/useDiscovery';
import LazySection from '../macro/LazySection';

/**
 * Libellés et UNITÉS des trois indicateurs — lues sur le back, pas supposées.
 *
 * Les trois n'ont PAS la même unité dans le même payload, et c'est le piège
 * habituel : `payout_ratio` et `fcf_dividend_coverage` sont des multiples sans
 * unité (une médiane de 1,22 veut dire 1,22 fois), `shares_change_pct` est
 * DÉJÀ en pourcent (une médiane de 8,26 veut dire +8,26 %). Un formateur
 * unique afficherait « 826 % » ou « 1,22 % » selon le sens de l'erreur.
 */
const METRIC_LABELS = {
  payout_ratio: {
    label: 'Taux de distribution',
    unit: 'ratio',
    help: 'Dividendes versés rapportés au résultat net. Au-dessus de 1, la société distribue plus qu’elle ne gagne sur l’exercice.',
  },
  fcf_dividend_coverage: {
    label: 'Couverture du dividende par les flux',
    unit: 'ratio',
    help: 'Flux d’exploitation moins investissements, rapportés aux dividendes versés.',
  },
  shares_change_pct: {
    label: 'Variation du nombre d’actions',
    unit: 'percent',
    help: 'Variation d’un exercice à l’autre. Positive, l’actionnaire est dilué ; négative, la société a racheté.',
  },
};

function formatByUnit(value, unit) {
  if (value === null || value === undefined) return '—';
  if (unit === 'percent') {
    return formatPercent(value, { alreadyPercent: true, decimals: 1, withSign: true });
  }
  return `${formatNumber(value, 2)} ×`;
}

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

/**
 * Distributions sectorielles des fondamentaux SEC — comparer les SECTEURS.
 *
 * **La route la plus chère à froid du chantier : jusqu'à douze cadres SEC**
 * pour l'année demandée et la précédente. Mesurée à 7,8 s le 2026-09-18, sur
 * un cache déjà partiellement chaud. Deux conséquences portées par ce
 * composant :
 *
 * 1. **Chargement au défilement** (`LazySection` → `visible` → `enabled` du
 *    hook), exactement comme les quatorze sections de la page Macro. Le hook
 *    ne part pas au montage de l'onglet.
 * 2. **Une requête à la fois.** Le sélecteur d'indicateur ne rappelle PAS la
 *    route : les trois indicateurs arrivent dans le même payload et le choix
 *    se fait côté client. Passer `metric` en paramètre ferait payer trois fois
 *    le même cadre SEC pour trois lectures de la même réponse.
 *
 * `retry: 0` sur le hook pour la même raison : une retentative paierait le
 * budget de débit de la SEC une seconde fois pour la même question.
 */
export default function SectorFundamentalsPane() {
  return (
    <LazySection id="sector-fundamentals">
      {(visible) => <Content visible={visible} />}
    </LazySection>
  );
}

function Content({ visible }) {
  const [metric, setMetric] = useState(null);
  const { data, isLoading, isError, isFetching } = useSectorFundamentals({
    enabled: visible,
  });

  if (!visible) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <h3 className="text-sm font-semibold text-text-primary">
          Distributions sectorielles (cadres SEC)
        </h3>
        <p className="text-xs text-text-tertiary mt-1">
          Chargée au défilement : cette requête peut coûter jusqu’à douze
          cadres SEC à froid.
        </p>
      </div>
    );
  }

  if (isLoading || isFetching) return <LoadingSkeleton className="h-[420px]" />;

  const view = sectorFundamentalsView(data, metric);
  if (view.status === 'unavailable') {
    return (
      <DataUnavailable
        reason={
          view.reasonLabel
            ? `Distributions sectorielles indisponibles : ${view.reasonLabel}`
            : 'Distributions sectorielles indisponibles'
        }
      />
    );
  }
  if (isError || view.status === 'empty') {
    return (
      <DataUnavailable reason="Les distributions sectorielles n’ont pas pu être chargées" />
    );
  }

  const meta = METRIC_LABELS[view.selected] ?? { label: view.selected, unit: 'ratio' };
  const medians = view.sectors
    .map((row) => row.median)
    .filter((value) => typeof value === 'number');
  const maxMedian = medians.length ? Math.max(...medians.map(Math.abs)) : 0;

  return (
    <div className="space-y-4">
      <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-sm font-semibold text-text-primary">
              Distributions sectorielles — exercice {view.year}
            </h3>
            <p className="text-xs text-text-tertiary mt-0.5">
              {view.definition} · taxonomie {view.taxonomy} ·{' '}
              {formatNumber(view.framesRequested, 0)} cadres SEC interrogés
            </p>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {view.keys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`px-2.5 py-1 rounded-btn text-xxs transition-colors ${
                  view.selected === key
                    ? 'bg-bg-hover text-text-primary'
                    : 'text-text-tertiary hover:text-text-secondary'
                }`}
              >
                {METRIC_LABELS[key]?.label ?? key}
              </button>
            ))}
          </div>
        </div>
        {meta.help && <p className="text-xxs text-text-tertiary">{meta.help}</p>}
      </div>

      {/* LES QUATRE LIMITES, toutes servies par le back et toutes rendues. La
          quatrième est celle qu'on oublie : un exercice EN COURS n'est pas
          comparable à un exercice clos, et les émetteurs manquants sont ceux
          qui déposent TARD, pas un échantillon au hasard. */}
      <div className="bg-bg-card border border-border rounded-card px-4 py-3 flex items-start gap-2.5">
        <AlertTriangle
          size={14}
          strokeWidth={1.5}
          className="text-text-tertiary mt-0.5 shrink-0"
        />
        <div className="space-y-1 min-w-0">
          {view.completeness && (
            <p className="text-xxs text-text-secondary leading-relaxed">
              Ce cadre porte {formatNumber(view.completeness.issuers_in_frames, 0)} émetteurs,
              soit {completenessLabel(view.completeness)} —{' '}
              {view.completeness.note}
            </p>
          )}
          {view.limitations && (
            <ul className="text-xxs text-text-tertiary leading-relaxed space-y-0.5">
              <li>· {view.limitations.taxonomy}</li>
              <li>· {view.limitations.prices}</li>
              <li>
                · {view.limitations.sector_source} —{' '}
                {formatNumber(view.completeness?.issuers_with_sector, 0)} émetteurs rattachés
                sur {formatNumber(view.completeness?.issuers_in_frames, 0)} ; les autres sont
                absents, jamais répartis au prorata.
              </li>
            </ul>
          )}
        </div>
      </div>

      <div className="bg-bg-card border border-border rounded-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className={`text-left ${HEAD_CLASS}`}>Secteur</th>
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Sociétés</th>
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Médiane</th>
                <th className={`${HEAD_CLASS} w-[24%]`} aria-label="Médiane relative" />
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Q1</th>
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Q3</th>
              </tr>
            </thead>
            <tbody>
              {view.sectors.map((row) => (
                <tr key={row.sector} className="border-b border-border last:border-b-0">
                  <td className="py-2 px-3 text-sm text-text-primary whitespace-nowrap">
                    {row.sector}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {formatNumber(row.n, 0)}
                  </td>
                  <td
                    className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
                      row.median === null ? 'text-text-tertiary' : 'text-text-primary'
                    }`}
                  >
                    {formatByUnit(row.median, meta.unit)}
                  </td>
                  <td className="py-2 px-3">
                    {typeof row.median === 'number' && maxMedian > 0 && (
                      <div className="h-1 bg-bg rounded-full overflow-hidden min-w-[60px]">
                        <div
                          className="h-full bg-semantic-info"
                          style={{
                            width: `${Math.max(1, (Math.abs(row.median) / maxMedian) * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {formatByUnit(row.q1, meta.unit)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {formatByUnit(row.q3, meta.unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Un secteur de moins de vingt sociétés garde son effectif et ses
          bornes mais perd ses quartiles. Le dire est ce qui évite de lire
          l'absence comme « ce secteur n'existe pas ». */}
      {view.withoutQuartiles.length > 0 && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {view.withoutQuartiles.length} secteur
          {view.withoutQuartiles.length > 1 ? 's' : ''} sans quartiles : moins de vingt
          sociétés dans le cadre, donc une médiane porterait sur trop peu de
          points. Leur effectif et leurs bornes restent servis.
        </p>
      )}

      <p className="text-xxs text-text-tertiary leading-relaxed">
        Les valeurs extrêmes ne sont pas écrêtées : un taux de distribution
        maximal de 1 056 686 est réel sur un résultat net proche de zéro. Ce
        sont les quartiles, non les bornes, qui décrivent le secteur.
      </p>
    </div>
  );
}
