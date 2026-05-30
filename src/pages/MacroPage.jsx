import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import MacroSection from '../components/macro/MacroSection';
import { useMacroEu } from '../hooks/useMacroEu';
import { useMacroUs } from '../hooks/useMacroUs';

const EU_INDICATORS = [
  { key: 'ecb_main_rate', label: 'Taux directeur BCE', format: 'percent' },
  { key: 'hicp', label: 'Inflation HICP', format: 'percent' },
  { key: 'gdp_eur', label: 'Croissance PIB', format: 'percent-signed' },
  { key: 'unemployment_eur', label: 'Taux de chômage', format: 'percent' },
  { key: 'euribor_3m', label: 'Euribor 3M', format: 'percent' },
  { key: 'estr', label: '€STR (taux au jour le jour)', format: 'percent' },
];

const US_INDICATORS = [
  { key: 'fed_funds_rate', label: 'Fed Funds Rate', format: 'percent' },
  { key: 'treasury_2y', label: 'Treasury 2 ans', format: 'percent' },
  { key: 'treasury_10y', label: 'Treasury 10 ans', format: 'percent' },
  { key: 'treasury_30y', label: 'Treasury 30 ans', format: 'percent' },
  { key: 'spread_10y_2y', label: 'Spread 10Y-2Y', format: 'percent-signed' },
  { key: 'cpi', label: 'Indice CPI', format: 'index' },
  { key: 'core_cpi', label: 'Core CPI', format: 'index' },
  { key: 'pce', label: 'Indice PCE', format: 'index' },
  { key: 'gdp', label: 'Croissance PIB', format: 'percent-signed' },
  { key: 'unemployment', label: 'Taux de chômage', format: 'percent' },
  { key: 'high_yield_spread', label: 'Spread High Yield', format: 'percent' },
  { key: 'dxy', label: 'Indice du dollar (DXY)', format: 'index' },
  { key: 'retail_sales', label: 'Ventes de détail', format: 'millions-usd' },
  { key: 'm2', label: 'Masse monétaire M2', format: 'billions-usd' },
];

export default function MacroPage() {
  const eu = useMacroEu();
  const us = useMacroUs();

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto space-y-8">
            <header>
              <h1 className="text-xl font-semibold text-text-primary">Macro Économique</h1>
              <p className="text-xs text-text-secondary mt-1">
                Indicateurs économiques zone euro (BCE) et États-Unis (FRED)
              </p>
            </header>

            <MacroSection
              title="Zone Euro"
              indicators={EU_INDICATORS}
              data={eu.data?.data}
              isLoading={eu.isLoading}
              isError={eu.isError}
            />

            <MacroSection
              title="États-Unis"
              indicators={US_INDICATORS}
              data={us.data?.data}
              isLoading={us.isLoading}
              isError={us.isError}
              footnote="Certaines séries FRED sont en cours de récupération. Mise à jour automatique en cours."
            />
          </div>
        </main>
      </div>
    </div>
  );
}
