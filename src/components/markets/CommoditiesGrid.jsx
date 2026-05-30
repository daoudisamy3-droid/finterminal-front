import MarketCard from './MarketCard';

const COMMODITY_LABELS = {
  GOLD: 'Or',
  SILVER: 'Argent',
  WTI: 'Pétrole WTI',
  BRENT: 'Pétrole Brent',
  NATGAS: 'Gaz Naturel',
  COPPER: 'Cuivre',
  WHEAT: 'Blé',
  CORN: 'Maïs',
  PLATINUM: 'Platine',
};

const ORDER = ['GOLD', 'SILVER', 'PLATINUM', 'COPPER', 'WTI', 'BRENT', 'NATGAS', 'WHEAT', 'CORN'];

const USX_KEYS = new Set(['WHEAT', 'CORN']);

function normalize(key, item) {
  const isUsx = USX_KEYS.has(key) || item?.currency === 'USX';
  if (!isUsx) {
    return {
      price: item?.price,
      change: item?.change,
      currency: item?.currency,
      suffix: undefined,
    };
  }
  const price = item?.price !== null && item?.price !== undefined ? item.price / 100 : null;
  const change = item?.change !== null && item?.change !== undefined ? item.change / 100 : null;
  return {
    price,
    change,
    currency: 'USD',
    suffix: '/bushel',
  };
}

export default function CommoditiesGrid({ data }) {
  const keys = ORDER.filter((k) => data && k in data);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {keys.map((key) => {
        const item = data[key] || {};
        const norm = normalize(key, item);
        return (
          <MarketCard
            key={key}
            name={COMMODITY_LABELS[key] || key}
            currency={norm.currency}
            price={norm.price}
            change={norm.change}
            percentChange={item.percent_change}
            priceDecimals={2}
            priceSuffix={norm.suffix}
          />
        );
      })}
    </div>
  );
}
