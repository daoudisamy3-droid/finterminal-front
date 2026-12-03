import { Newspaper, ExternalLink, Tag } from 'lucide-react';
import { formatRelativeTime } from '../../utils/date';

/**
 * Un article du fil de la fiche. Un vrai lien (clic du milieu, copie, lecteur
 * d'écran), la date absolue À CÔTÉ de l'âge relatif, et — sur la recherche
 * Yahoo par le nom — la façon dont l'article a été rattaché à la cotation.
 */
export default function NewsCard({ news }) {
  if (!news) return null;

  let hostname = "Lire l'article";
  try {
    hostname = new URL(news.url).hostname.replace(/^www\./, '');
  } catch {
    /* garder le libellé par défaut */
  }

  return (
    <a
      href={news.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group bg-bg-card border border-border rounded-card p-4 hover:bg-bg-hover hover:border-text-tertiary transition-colors flex flex-col sm:flex-row gap-4"
    >
      <div className="flex-shrink-0 w-full sm:w-24 h-18 rounded overflow-hidden bg-bg-hover border border-border flex items-center justify-center">
        {news.image ? (
          <img
            src={news.image}
            alt=""
            className="w-full h-full object-cover"
            loading="lazy"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        ) : (
          <Newspaper size={28} strokeWidth={1.2} className="text-text-tertiary" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5">
          {news.site && (
            <span className="text-xxs uppercase tracking-wider text-semantic-info font-semibold">
              {news.site}
            </span>
          )}
          {news.published && (
            <span className="text-xxs text-text-tertiary">
              {formatRelativeTime(news.published)}
              {news.publishedText && <span className="font-mono"> · {news.publishedText}</span>}
            </span>
          )}
          {news.attachmentLabel && (
            <span
              className="inline-flex items-center gap-1 text-xxs text-text-secondary border border-border rounded px-1.5"
              title="Comment l'article a été rattaché à cette cotation"
            >
              <Tag size={10} strokeWidth={1.5} />
              {news.attachmentLabel}
            </span>
          )}
        </div>

        <h3 className="text-base font-semibold text-text-primary mb-1.5 line-clamp-2 group-hover:text-semantic-info transition-colors">
          {news.title}
        </h3>

        {news.summary && (
          <p className="text-sm text-text-secondary line-clamp-2 mb-2">{news.summary}</p>
        )}

        <div className="flex items-center gap-1 text-xxs text-text-tertiary">
          <ExternalLink size={11} strokeWidth={1.5} />
          <span className="font-mono truncate">{hostname}</span>
        </div>
      </div>
    </a>
  );
}
