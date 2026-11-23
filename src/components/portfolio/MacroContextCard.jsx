import { DataUnavailable, LoadingSkeleton } from '../ui';
import PortfolioConnections from '../markets/shared/PortfolioConnections';
import { usePortfolioMacroContext } from '../../hooks/usePortfolioMacroContext';
import { macroContextView } from '../../utils/fxEurUsd';

/**
 * Portefeuille › Risque : mes titres face à leurs indices et matières (F2-f).
 * Même composant que Marchés › Indices et Matières, même clé de requête. Ce
 * que Marchés tait, la carte le dit : les lignes servies SANS indice ni
 * matière sont nommées (en production le 2026-11-22 : trois lignes sur six),
 * sans cause — le back rend `null` pour une absence de rapprochement comme
 * pour une cotation manquée. Des variations du jour, aucun jugement.
 */
export default function MacroContextCard({ enabled = true }) {
  const query = usePortfolioMacroContext(enabled);
  const view = macroContextView(query.data, { isLoading: !enabled || query.isLoading, isError: query.isError });

  if (view.state === 'loading') return <LoadingSkeleton className="h-40" />;
  if (view.state === 'failed') return <DataUnavailable reason="Impossible de charger les indices et matières des positions" />;
  if (view.state === 'malformed') return <DataUnavailable reason="Réponse du contexte macro illisible" />;

  return (
    // Le titre « Mes titres face aux indices et matières » est celui du Panel
    // qui entoure la carte en Portefeuille › Risque (F3-c).
    <div className="space-y-4" data-testid="macro-context-card">
      {view.state === 'empty' ? (
        <p className="text-sm text-text-secondary">Aucune ligne ouverte : aucun indice ni matière à rapprocher.</p>
      ) : (
        <>
          <p className="text-xs text-text-secondary">
            Variation du jour de l’indice de référence et des matières premières associés à chaque ligne ouverte.
          </p>
          <PortfolioConnections data={query.data} linkType="index" title="Indices de référence" />
          <PortfolioConnections data={query.data} linkType="commodities" title="Matières premières" />
          {view.bare.length > 0 && (
            <p className="text-xs text-text-tertiary">
              Sans indice ni matière servis : {view.bare.join(', ')}.
            </p>
          )}
        </>
      )}
    </div>
  );
}
