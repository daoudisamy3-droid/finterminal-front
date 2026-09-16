import { SEMANTIC_COLORS } from './colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

const TABS = [
  { key: 'indices', label: 'Indices' },
  { key: 'forex', label: 'Devises' },
  { key: 'commodities', label: 'Matières premières' },
  { key: 'ipo', label: 'IPO' },
];

export default function SubTabNav({ active, onChange }) {
  return (
    <nav
      className="flex items-center gap-1"
      style={{ borderBottom: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, fontFamily: SANS }}
    >
      {TABS.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            className="relative h-9 transition-colors"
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
