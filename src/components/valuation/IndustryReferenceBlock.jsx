import { Landmark } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import {
  INDUSTRY_GAP_NOTE,
  INDUSTRY_MALFORMED,
  INDUSTRY_NAME_MATCH,
  INDUSTRY_PERSONAL,
  INDUSTRY_STALE,
  INDUSTRY_SUBTITLE,
  INDUSTRY_TITLE,
  INDUSTRY_UNKNOWN_REASON,
  INDUSTRY_UNREACHABLE,
} from './industryReferenceLabels';

/**
 * Repères Damodaran (F139) dans Valorisation › Intrinsèque : coût du capital et
 * marges du SECTEUR, prime de risque du PAYS. Chaque bloc porte sa source
 * (auteur, millésime, fichier, lien) et le secteur son nombre de sociétés.
 * Quatre états, plus le titre hors liste (une réponse) et le corps illisible.
 */
export default function IndustryReferenceBlock({ query }) {
  const { data: view, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className="h-72" />;
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={INDUSTRY_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{INDUSTRY_MALFORMED}</p>
      </Frame>
    );
  }
  if (view.state === 'refused') {
    return (
      <Frame>
        <Why reason={view.reason} />
      </Frame>
    );
  }
  const { industry, country } = view;
  return (
    <Frame>
      {view.meaning && <p className="text-xs text-text-secondary leading-relaxed">{view.meaning}</p>}
      {view.matchedByName && <p className="text-xxs text-text-tertiary">{INDUSTRY_NAME_MATCH}</p>}

      {industry && (
        <SubBlock title={`Secteur selon l’auteur : ${industry.name ?? '—'}`}>
          <p className="text-xxs text-text-tertiary">
            {formatNumber(industry.firms, 0)} {industry.firms === 1 ? 'société' : 'sociétés'} dans la moyenne ·{' '}
            {industry.regionLabel ?? '—'} · en dollars
          </p>
          <Row label="Coût du capital du secteur">{pct(industry.costOfCapital)}</Row>
          <Row label="Coût des fonds propres du secteur">{pct(industry.costOfEquity)}</Row>
          <Margin label="Marge brute du secteur" margin={industry.margins.gross} />
          <Margin label="Marge opérationnelle du secteur" margin={industry.margins.operating} />
          <Margin label="Marge nette du secteur" margin={industry.margins.net} />
          <Sources sources={industry.sources} />
        </SubBlock>
      )}

      {country && (
        <SubBlock title={`Pays selon l’auteur : ${country.name ?? '—'}`}>
          {country.reason ? (
            <Why reason={country.reason} />
          ) : (
            <>
              <Row label="Prime de risque des actions du pays (totale)">{pct(country.totalPremium)}</Row>
              <Row label="dont prime d’un marché mûr">{pct(country.maturePremium)}</Row>
              <Row label="dont prime propre au pays">{pct(country.countryPremium)}</Row>
              <Row label="Notation Moody’s du pays">{country.rating ?? '—'}</Row>
            </>
          )}
          <Sources sources={country.source ? [country.source] : []} />
        </SubBlock>
      )}

      <p className="text-xxs text-text-tertiary leading-relaxed">{INDUSTRY_GAP_NOTE}</p>
      <p className="text-xxs text-text-tertiary">{INDUSTRY_PERSONAL}</p>
    </Frame>
  );
}

const pct = (v) => formatPercent(v, { alreadyPercent: false, withSign: false, decimals: 2 });

function Margin({ label, margin }) {
  return (
    <>
      <Row label={label}>{pct(margin.value)}</Row>
      {margin.value === null && margin.reason && (
        <p className="text-xxs text-text-tertiary text-right">{margin.reason.text ?? margin.reason.code}</p>
      )}
    </>
  );
}

function Sources({ sources }) {
  return (
    <ul className="space-y-0.5 pt-1">
      {sources.map((s) => (
        <li key={s.file} className="text-xxs text-text-tertiary">
          {s.author ?? '—'} · millésime du {formatDateShort(s.asOf)} · fichier{' '}
          {s.url ? (
            <a href={s.url} target="_blank" rel="noreferrer" className="underline hover:text-text-secondary">
              {s.file}
            </a>
          ) : (
            (s.file ?? '—')
          )}
          {s.page && (
            <>
              {' · '}
              <a href={s.page} target="_blank" rel="noreferrer" className="underline hover:text-text-secondary">
                page de l’auteur
              </a>
            </>
          )}
          {s.stale && ` · ${INDUSTRY_STALE}`}
        </li>
      ))}
    </ul>
  );
}

function Why({ reason }) {
  if (!reason) return <p className="text-xs text-text-secondary">{INDUSTRY_MALFORMED}</p>;
  return (
    <p className="text-xs text-text-secondary leading-relaxed">
      {reason.text ?? (
        <>
          {INDUSTRY_UNKNOWN_REASON} <span className="font-mono">{reason.code}</span>
        </>
      )}
    </p>
  );
}

function SubBlock({ title, children }) {
  return (
    <div className="border border-border rounded-card p-4 space-y-2">
      <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{title}</h4>
      {children}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-xs">
      <span className="text-text-secondary">{label}</span>
      <span className="font-mono font-tabular text-text-primary text-right">{children}</span>
    </div>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Landmark size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{INDUSTRY_TITLE}</h3>
        </div>
        <p className="text-xs text-text-secondary leading-relaxed">{INDUSTRY_SUBTITLE}</p>
      </div>
      {children}
    </div>
  );
}
