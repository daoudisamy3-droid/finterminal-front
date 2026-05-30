import MarketCard from './MarketCard';

const INDEX_LABELS = {
  SP500: 'S&P 500',
  NASDAQ: 'NASDAQ',
  DOW: 'Dow Jones',
  RUSSELL2000: 'Russell 2000',
  VIX: 'VIX (Volatilité)',
  CAC40: 'CAC 40',
  DAX: 'DAX',
  FTSE100: 'FTSE 100',
  EURO_STOXX_50: 'Euro Stoxx 50',
  NIKKEI: 'Nikkei 225',
  HANG_SENG: 'Hang Seng',
  KOSPI: 'KOSPI',
  ASX200: 'ASX 200',
};

const ORDER = [
  'SP500',
  'NASDAQ',
  'DOW',
  'RUSSELL2000',
  'VIX',
  'CAC40',
  'DAX',
  'FTSE100',
  'EURO_STOXX_50',
  'NIKKEI',
  'HANG_SENG',
  'KOSPI',
  'ASX200',
];

export default function IndicesGrid({ data }) {
  const keys = ORDER.filter((k) => data && k in data);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {keys.map((key) => {
        const item = data[key] || {};
        return (
          <MarketCard
            key={key}
            name={INDEX_LABELS[key] || key}
            currency={item.currency}
            price={item.price}
            change={item.change}
            percentChange={item.percent_change}
            priceDecimals={2}
          />
        );
      })}
    </div>
  );
}
