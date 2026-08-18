import { ExternalLink } from 'lucide-react';
import { formatDateShort } from '../../utils/date';

export default function ProxyFooter({ proxy, disclaimer }) {
  if (!proxy && !disclaimer) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card px-4 py-3 space-y-2">
      {proxy && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xxs text-text-tertiary">
          <span>
            Source : {proxy.form ?? 'proxy'}
            {proxy.entityName ? ` — ${proxy.entityName}` : ''}
          </span>
          {proxy.filedDate && (
            <span className="font-mono">
              Déposé le {formatDateShort(proxy.filedDate)}
            </span>
          )}
          {proxy.accessionNumber && (
            <span className="font-mono">{proxy.accessionNumber}</span>
          )}
          {/* Le lien doit toujours aboutir : c'est le dernier recours du
              lecteur quand un chiffre a été retiré du payload. */}
          {proxy.edgarUrl && (
            <a
              href={proxy.edgarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-text-secondary hover:text-text-primary transition-colors"
            >
              Consulter sur EDGAR
              <ExternalLink size={11} />
            </a>
          )}
        </div>
      )}
      {disclaimer && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {disclaimer}
        </p>
      )}
    </div>
  );
}
