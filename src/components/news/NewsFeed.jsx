import { useTickerNewsFull } from '../../hooks/useTickerNewsFull';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import NewsCard from './NewsCard';

export default function NewsFeed({ symbol }) {
  const { data: news, isLoading, isError } = useTickerNewsFull(symbol);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <LoadingSkeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  if (isError || !news || news.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <DataUnavailable reason="Aucune actualité disponible pour ce ticker" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4 px-1">
        <h2 className="text-sm font-semibold text-text-primary">
          Actualités récentes
        </h2>
        <span className="text-xxs uppercase tracking-wider text-text-tertiary">
          {news.length} article{news.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="space-y-3">
        {news.map((item) => (
          <NewsCard key={item.id} news={item} />
        ))}
      </div>
    </div>
  );
}
