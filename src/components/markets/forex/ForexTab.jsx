import { useSearchParams } from 'react-router-dom';

import { LoadingSkeleton, DataUnavailable } from '../../ui';
import EurUsdHero from './EurUsdHero';
import ForexMatrix from './ForexMatrix';
import ForexConverter from './ForexConverter';
import ForexTable from './ForexTable';
import ForexPairDetail from './ForexPairDetail';
import PortfolioForexImpact from './PortfolioForexImpact';
import { useMarketsForex } from '../../../hooks/useMarketsForex';
import { pairCode } from '../../../utils/fxDetail';
import { useMarketColors } from '../colors';

const codeOfRow = (row) => pairCode(row.key, row);

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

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

export default function ForexTab() {
  const forex = useMarketsForex();
  // La paire ouverte vit dans l'adresse (`?paire=EURUSD`) : un lien la rouvre.
  const [params, setParams] = useSearchParams();

  if (forex.isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-[180px]" />
        <LoadingSkeleton className="h-[240px]" />
        <LoadingSkeleton className="h-[100px]" />
        <LoadingSkeleton className="h-[320px]" />
      </div>
    );
  }

  if (forex.isError || !forex.data?.data) {
    return <DataUnavailable reason="Impossible de charger les devises" />;
  }

  const data = forex.data.data;
  // Seule une paire du tableau s'ouvre : une adresse inventée ne part pas au back.
  const labels = new Map(
    Object.entries(data).map(([key, item]) => [pairCode(key, item), key]).filter(([code]) => code)
  );
  const asked = params.get('paire');
  const selected = asked && labels.has(asked) ? asked : null;
  const select = (code) => {
    const next = new URLSearchParams(params);
    if (code && code !== selected) next.set('paire', code);
    else next.delete('paire');
    setParams(next, { replace: true });
  };

  return (
    <div>
      <div style={{ marginBottom: '28px' }}>
        <EurUsdHero data={data} />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <SectionLabel>Matrice des taux croisés</SectionLabel>
        <ForexMatrix data={data} />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <ForexConverter data={data} />
      </div>

      <div style={{ marginBottom: '28px' }}>
        <SectionLabel>Toutes les paires</SectionLabel>
        <ForexTable data={data} onOpen={select} openCode={selected} codeOf={codeOfRow} />
        <p className="text-xxs text-text-tertiary mt-2">
          Un clic sur une paire ouvre son détail depuis 1999, sur les taux de référence de la BCE (pas sur les cours du tableau).
        </p>
      </div>

      {selected && (
        <div style={{ marginBottom: '28px' }}>
          <ForexPairDetail key={selected} pair={selected} label={labels.get(selected)} onClose={() => select(null)} />
        </div>
      )}

      <PortfolioForexImpact />
    </div>
  );
}
