import { useSearchParams } from 'react-router-dom';

import { LoadingSkeleton, DataUnavailable } from '../../ui';
import IndicesKpiBanner from './IndicesKpiBanner';
import IndicesHeatmap from './IndicesHeatmap';
import IndicesTable from './IndicesTable';
import IndexDetail from './IndexDetail';
import PortfolioConnections from '../shared/PortfolioConnections';
import { useMarketsIndices } from '../../../hooks/useMarketsIndices';
import { usePortfolioMacroContext } from '../../../hooks/usePortfolioMacroContext';
import { indexCode } from '../../../utils/indexDetail';
import { INDEX_LABELS } from '../labels';
import { useMarketColors } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

const codeOfRow = (row) => indexCode(row);

function SectionLabel({ children }) {
  const C = useMarketColors();
  return (
    <h2
      className="text-[10px] uppercase tracking-[0.08em] font-medium mb-2.5"
      style={{ color: C.textSecondary, fontFamily: SANS }}
    >
      {children}
    </h2>
  );
}

// `detail` : le sous-onglet Indices ouvre la fiche d'un indice au clic (F192) ;
// l'Aperçu monte le même écran sans elle, et ne lit donc jamais sa route.
export default function IndicesTab({ detail = false }) {
  const indices = useMarketsIndices();
  const macroCtx = usePortfolioMacroContext();
  // L'indice ouvert vit dans l'adresse (`?indice=GSPC`) : un lien le rouvre.
  const [params, setParams] = useSearchParams();

  if (indices.isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-[110px]" />
        <LoadingSkeleton className="h-[320px]" />
        <LoadingSkeleton className="h-[380px]" />
      </div>
    );
  }

  if (indices.isError || !indices.data?.data) {
    return <DataUnavailable reason="Impossible de charger les indices" />;
  }

  const data = indices.data.data;
  // Seul un indice de cours du tableau s'ouvre : une adresse inventée, ou le
  // VIX, ne part pas au back.
  const labels = new Map(
    Object.entries(data).map(([key, item]) => [indexCode(item), INDEX_LABELS[key] ?? key]).filter(([code]) => code)
  );
  const asked = detail ? params.get('indice') : null;
  const selected = asked && labels.has(asked) ? asked : null;
  const select = (code) => {
    const next = new URLSearchParams(params);
    if (code && code !== selected) next.set('indice', code);
    else next.delete('indice');
    setParams(next, { replace: true });
  };

  return (
    <div>
      <div style={{ marginBottom: '28px' }}>
        <IndicesKpiBanner data={data} />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <IndicesHeatmap data={data} />
      </div>

      <div style={{ marginBottom: '28px' }}>
        <SectionLabel>Tableau détaillé</SectionLabel>
        <IndicesTable
          data={data}
          onOpen={detail ? select : null}
          openCode={selected}
          codeOf={detail ? codeOfRow : null}
        />
        {detail && (
          <p className="text-xxs text-text-tertiary mt-2">
            Un clic sur le nom d’un indice ouvre sa fiche sur tout son historique (cours de l’indice, dividendes non réinvestis). Le VIX
            n’en a pas : c’est une volatilité, pas le prix d’un panier d’actions.
          </p>
        )}
      </div>

      {selected && (
        <div style={{ marginBottom: '28px' }}>
          <IndexDetail key={selected} code={selected} label={labels.get(selected)} onClose={() => select(null)} />
        </div>
      )}

      {macroCtx.data && (
        <PortfolioConnections
          data={macroCtx.data}
          linkType="index"
          title="Vos positions et leurs indices"
        />
      )}
    </div>
  );
}
