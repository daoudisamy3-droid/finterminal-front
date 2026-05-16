import { ExternalLink } from 'lucide-react';
import { useTickerNews } from '../../hooks/useTickerNews';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatDateRelative } from '../../utils/date';

export default function RecentNewsCard({ symbol }) {
  const { data: news, isLoading, isError } = useTickerNews(symbol, 3);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <LoadingSkeleton className="h-24" />
      </div>
    );
  }

  if (isError || !news || news.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <DataUnavailable reason="Pas de news disponibles" />
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-4">
        Dernières news
      </div>
      <div className="divide-y divide-border">
        {news.map((item, idx) => (
          <a
            key={item.url || idx}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0 hover:bg-bg-hover -mx-2 px-2 rounded transition-colors group"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
                  {item.source || 'Source inconnue'}
                </span>
                <span className="text-xxs text-text-tertiary">·</span>
                <span className="text-xxs text-text-tertiary">
                  {formatDateRelative(item.publishedDate)}
                </span>
              </div>
              <div className="text-sm text-text-primary group-hover:text-sunset-orange transition-colors line-clamp-2">
                {item.title}
              </div>
            </div>
            <ExternalLink
              size={14}
              strokeWidth={1.5}
              className="text-text-tertiary group-hover:text-text-primary shrink-0 mt-1"
            />
          </a>
        ))}
      </div>
    </div>
  );
}
