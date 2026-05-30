import MarketCard from './MarketCard';

function pairLabel(key, fallbackName) {
  if (fallbackName && fallbackName.includes('/')) return fallbackName;
  const m = key.match(/^([A-Z]{3})([A-Z]{3})$/);
  if (m) return `${m[1]}/${m[2]}`;
  return key.replace(/_/g, '/');
}

export default function ForexGrid({ data }) {
  if (!data) return null;
  const keys = Object.keys(data);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {keys.map((key) => {
        const item = data[key] || {};
        const label = pairLabel(key, item.name);
        return (
          <MarketCard
            key={key}
            name={label}
            currency={item.currency}
            price={item.price}
            change={item.change}
            percentChange={item.percent_change}
            priceDecimals={4}
          />
        );
      })}
    </div>
  );
}
