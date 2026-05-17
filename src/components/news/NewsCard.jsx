import { Newspaper, ExternalLink } from 'lucide-react';
import { formatRelativeTime } from '../../utils/date';

export default function NewsCard({ news }) {
  if (!news) return null;

  const handleClick = () => {
    if (news.link) {
      window.open(news.link, '_blank', 'noopener,noreferrer');
    }
  };

  let hostname = "Lire l'article";
  try {
    if (news.link) hostname = new URL(news.link).hostname.replace(/^www\./, '');
  } catch {
    /* keep default */
  }

  return (
    <article
      onClick={handleClick}
      className="group bg-bg-card border border-border rounded-card p-4 hover:bg-bg-hover hover:border-text-tertiary transition-all cursor-pointer flex gap-4"
    >
      <div className="flex-shrink-0 w-24 h-18 rounded overflow-hidden bg-bg-hover border border-border flex items-center justify-center">
        {news.thumbnailUrl ? (
          <img
            src={news.thumbnailUrl}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        ) : (
          <Newspaper
            size={28}
            strokeWidth={1.2}
            className="text-text-tertiary"
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          {news.provider && (
            <span className="text-xxs uppercase tracking-wider text-semantic-info font-semibold">
              {news.provider}
            </span>
          )}
          {news.provider && news.pubDate && (
            <span className="text-xxs text-text-tertiary">·</span>
          )}
          {news.pubDate && (
            <span className="text-xxs text-text-tertiary">
              {formatRelativeTime(news.pubDate)}
            </span>
          )}
        </div>

        <h3 className="text-base font-semibold text-text-primary mb-1.5 line-clamp-2 group-hover:text-semantic-info transition-colors">
          {news.title}
        </h3>

        {news.summary && (
          <p className="text-sm text-text-secondary line-clamp-2 mb-2">
            {news.summary}
          </p>
        )}

        <div className="flex items-center gap-1 text-xxs text-text-tertiary">
          <ExternalLink size={11} strokeWidth={1.5} />
          <span className="font-mono truncate">{hostname}</span>
        </div>
      </div>
    </article>
  );
}
