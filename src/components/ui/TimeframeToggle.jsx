export default function TimeframeToggle({ options, value, onChange }) {
  return (
    <div className="inline-flex items-center gap-1">
      {options.map((opt) => {
        const isActive = opt === value;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`px-3 py-1.5 rounded-btn font-medium text-xs transition-colors ${
              isActive
                ? 'bg-bg-hover text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}
