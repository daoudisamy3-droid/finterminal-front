const TABS = [
  { key: 'indices', label: 'Indices' },
  { key: 'forex', label: 'Devises' },
  { key: 'commodities', label: 'Matières premières' },
];

export default function SubTabNav({ active, onChange }) {
  return (
    <nav className="flex items-center gap-1 border-b border-border">
      {TABS.map((tab) => {
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChange(tab.key)}
            className={`relative px-4 h-9 text-sm transition-colors ${
              isActive
                ? 'text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab.label}
            {isActive && (
              <span
                className="absolute left-0 right-0 -bottom-px h-0.5 bg-semantic-premium"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
