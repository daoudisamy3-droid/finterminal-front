import { SEMANTIC_COLORS } from './colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

// Neuf onglets (le neuvième, `sessions`, lit le calendrier des places : F13 ;
// le huitième, `movers`, lit les écrans Yahoo : R56-2 ; le
// septième, `volatility`, lit Cboe : R23-2). Six à l'origine. À huit, la barre
// prend `overflow-x-auto` et des boutons `shrink-0`, le même filet que
// `TickerTabs` et la barre du Portefeuille. `sectors` et `valuation` viennent du chantier de découverte :
// ils entrent ici et pas dans une page à part parce qu'ils répondent à la
// même question que les trois premiers — « où en est le marché » — et non à
// « que vaut ce titre ». Les sous-onglets restent du `useState` local et non
// des routes, comme les quatre d'origine.
const TABS = [
  { key: 'indices', label: 'Indices' },
  { key: 'sectors', label: 'Secteurs' },
  { key: 'valuation', label: 'Valorisation' },
  { key: 'forex', label: 'Devises' },
  { key: 'commodities', label: 'Matières premières' },
  { key: 'ipo', label: 'IPO & splits' },
  { key: 'volatility', label: 'Volatilité' },
  { key: 'movers', label: 'Mouvements du jour' },
  { key: 'sessions', label: 'Séances' },
];

export default function SubTabNav({ active, onChange }) {
  return (
    <nav
      className="flex items-center gap-1 overflow-x-auto"
      style={{ borderBottom: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, fontFamily: SANS }}
    >
      {TABS.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            className="relative h-9 shrink-0 whitespace-nowrap transition-colors"
            style={{
              padding: '0 16px',
              fontSize: '13px',
              fontWeight: isActive ? 600 : 500,
              color: isActive ? SEMANTIC_COLORS.textPrimary : SEMANTIC_COLORS.textSecondary,
              fontFamily: SANS,
            }}
          >
            {tab.label}
            {isActive && (
              <span
                className="absolute left-0 right-0 -bottom-px h-0.5"
                style={{ backgroundColor: SEMANTIC_COLORS.amber }}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
