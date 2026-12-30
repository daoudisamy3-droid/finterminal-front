import { useMemo, useState } from 'react';
import { LoadingSkeleton } from '../../ui';
import { useMarketsSectorDetail } from '../../../hooks/useMarketsSectorDetail';
import { mergeSectorDetailPages, useMarketsSectorDetailPages } from '../../../hooks/useMarketsSectorDetailPages';
import { countrySectorDetailView, fxSentence, topOverHalfSentence } from '../../../utils/countrySectors';
import { formatNumber } from '../../../utils/format';
import { ATTACHED_BY_LABELS, SECTOR_MARKETS } from './sectorMarketLabels';
import SymbolLink from '../movers/SymbolLink';

function Perf({ g, horizonLabel }) {
  if (g.value != null) {
    return (
      <>
        <span className="font-mono font-tabular text-text-primary">{g.valueDisplay}</span>
        {g.eur && g.currency && <span className="text-text-tertiary"> en {g.currency}</span>}
        <span className="text-text-tertiary"> {horizonLabel.toLowerCase()}, depuis le {g.refDate ?? '—'}</span>
        {g.eur && (
          <span className="text-text-tertiary">
            {' · en euros : '}
            {g.eur.value != null ? (
              <>
                <span className="font-mono font-tabular text-text-primary">{g.eur.display}</span>
                {g.eur.fx && <> ({fxSentence(g.eur.fx)})</>}
              </>
            ) : (
              <>
                <span className="font-mono">—</span> {g.eur.reasonLabel}
              </>
            )}
          </span>
        )}
      </>
    );
  }
  return (
    <>
      <span className="font-mono">—</span> <span className="text-text-secondary">{g.reasonLabel}</span>
    </>
  );
}

/**
 * Détail d'un secteur d'un pays (P30 étape 2) : ses industries, puis ses
 * sociétés (une ligne par société, ordre servi), chacune ouvrant sa fiche.
 * Une requête, au clic seulement ; le marché part avec la clé du secteur.
 * Un marché à `companiesPageSize` (Japon) lit ses sociétés par pages : la
 * première au clic, les suivantes à la demande.
 */
export default function CountrySectorDetail({ sectorKey, market, horizon, onClose }) {
  const entry = SECTOR_MARKETS.find((m) => m.api === market);
  const pageSize = entry?.companiesPageSize ?? null;
  const single = useMarketsSectorDetail(pageSize ? null : sectorKey, market);
  const paged = useMarketsSectorDetailPages(pageSize ? sectorKey : null, market, pageSize);
  const pagedData = useMemo(() => mergeSectorDetailPages(paged.data?.pages), [paged.data]);
  const query = pageSize ? { data: pagedData, isLoading: paged.isLoading, isError: paged.isError } : single;
  const homeDomicile = entry?.domicile ?? null;
  const view = useMemo(
    () =>
      countrySectorDetailView(query.data, { isLoading: query.isLoading, isError: query.isError }, horizon, {
        homeDomicile,
      }),
    [query.data, query.isLoading, query.isError, horizon, homeDomicile]
  );
  const [industry, setIndustry] = useState(null);

  const ready = view.state === 'ready';
  const title = ready ? view.sectorLabel : sectorKey;
  const shown = ready
    ? view.companies.filter((c) => {
        if (industry == null) return true;
        const row = view.industries.find((i) => i.id === industry);
        return row?.missing ? c.industry == null : c.industry === row?.industry;
      })
    : [];
  const chosen = ready && industry != null ? view.industries.find((i) => i.id === industry) : null;
  const page = ready ? view.companiesPage : null;
  const partial = page != null && page.complete !== true;

  return (
    <section className="space-y-3" aria-label={`Détail du secteur ${title}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary">{title} en détail</h3>
        <button type="button" onClick={onClose} className="px-2 py-0.5 text-xs rounded-card border border-border text-text-secondary">
          Fermer
        </button>
      </div>
      {view.state === 'pending' && <LoadingSkeleton className="h-48" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">Le détail de ce secteur n’a pas pu être chargé. La carte ci-dessus n’est pas concernée.</p>
      )}
      {view.state === 'none' && (
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucun détail servi pour ce secteur.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
        </p>
      )}
      {ready && (
        <>
          {view.sector && (
            <p className="text-xs text-text-secondary">
              {view.sector.companiesCountDisplay} sociétés · séance du {view.asOf ?? '—'} · <Perf g={view.sector} horizonLabel={view.horizonLabel} />
            </p>
          )}
          <div className="space-y-1">
            <h4 className="text-xs font-semibold text-text-primary">Industries</h4>
            <p className="text-xxs text-text-tertiary">
              Industrie lue dans {view.industrySource ?? 'une source non servie'}, nom tel que servi. Un clic filtre la liste des sociétés.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-text-tertiary border-b border-border">
                    <th className="py-1 pr-3 font-normal">Industrie</th>
                    <th className="py-1 pr-3 font-normal text-right">Sociétés</th>
                    <th className="py-1 pr-3 font-normal">Première société</th>
                    <th className="py-1 font-normal">Performance · {view.horizonLabel}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.industries.map((i) => (
                    <tr key={i.id} className="border-b border-border">
                      <td className="py-1 pr-3">
                        <button
                          type="button"
                          aria-pressed={industry === i.id}
                          onClick={() => setIndustry(industry === i.id ? null : i.id)}
                          className={`text-left underline-offset-2 hover:underline ${i.missing ? 'text-text-secondary italic' : 'text-text-primary'} ${industry === i.id ? 'font-semibold' : ''}`}
                        >
                          {i.label}
                        </button>
                      </td>
                      <td className="py-1 pr-3 text-right font-mono font-tabular text-text-primary">{i.companiesCountDisplay}</td>
                      <td className="py-1 pr-3 text-text-secondary">
                        {i.topCompany ? <>{i.topCompany.name} <span className="font-mono font-tabular">{i.topCompany.weightDisplay}</span></> : '—'}
                      </td>
                      <td className="py-1 text-xxs"><Perf g={i} horizonLabel={view.horizonLabel} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-xs font-semibold text-text-primary">
                Sociétés{chosen ? ` · ${chosen.label}` : ''} ({formatNumber(shown.length, 0)})
              </h4>
              {partial && (
                <span className="text-xxs text-text-secondary">
                  {formatNumber(page.loaded, 0)} chargées sur {formatNumber(page.total, 0)} dans le secteur
                </span>
              )}
              {chosen && (
                <button type="button" onClick={() => setIndustry(null)} className="px-2 py-0.5 text-xxs rounded-card border border-border text-text-secondary">
                  Toutes les industries
                </button>
              )}
            </div>
            <p className="text-xxs text-text-tertiary">
              Une ligne par société, dans l’ordre servi. Poids : part de la capitalisation du secteur. Un symbole ouvre la fiche.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs" aria-label="Sociétés du secteur">
                <thead>
                  <tr className="text-left text-text-tertiary border-b border-border">
                    <th className="py-1 pr-3 font-normal">Symbole</th>
                    <th className="py-1 pr-3 font-normal">Société</th>
                    <th className="py-1 pr-3 font-normal">Industrie</th>
                    <th className="py-1 pr-3 font-normal text-right">Capitalisation</th>
                    <th className="py-1 pr-3 font-normal text-right">Poids</th>
                    <th className="py-1 font-normal text-right">Cours</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.isin ?? c.symbol} className="border-b border-border">
                      <td className="py-1 pr-3">
                        {c.opensTicker ? <SymbolLink symbol={c.symbol} /> : <span className="font-mono">{c.symbol ?? '—'}</span>}
                      </td>
                      <td className="py-1 pr-3 text-text-primary">
                        {c.name}
                        {c.attachedBy && (
                          <span className="block text-xxs text-text-secondary">
                            {ATTACHED_BY_LABELS[c.attachedBy]}
                            {c.domicile && <>, domicile {c.domicile}</>}
                          </span>
                        )}
                      </td>
                      <td className="py-1 pr-3 text-text-secondary">{c.industry ?? 'non renseignée'}</td>
                      <td className="py-1 pr-3 text-right font-mono font-tabular text-text-primary">
                        {c.hasMarketCap ? c.marketCapDisplay : <span title="capitalisation non servie">—</span>}
                      </td>
                      <td className="py-1 pr-3 text-right font-mono font-tabular text-text-primary">{c.weightDisplay}</td>
                      <td className="py-1 text-right font-mono font-tabular text-text-primary">{c.priceDisplay}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {partial && chosen && (
              <p className="text-xxs text-text-secondary">
                Filtre appliqué aux sociétés chargées seulement : l’industrie en compte {chosen.companiesCountDisplay}.
              </p>
            )}
            {partial && paged.hasNextPage && (
              <button
                type="button"
                onClick={() => paged.fetchNextPage()}
                disabled={paged.isFetchingNextPage}
                className="px-2 py-0.5 text-xxs rounded-card border border-border text-text-secondary disabled:opacity-60"
              >
                {paged.isFetchingNextPage
                  ? 'Chargement…'
                  : `Afficher les ${formatNumber(Math.min(pageSize, page.total - page.loaded), 0)} suivantes`}
              </button>
            )}
            {paged.isFetchNextPageError && (
              <p className="text-xxs text-text-secondary">La page suivante n’a pas pu être chargée ; les sociétés déjà affichées restent valables.</p>
            )}
            {view.sector && topOverHalfSentence(view.sector, 'du secteur') && (
              <p className="text-xxs text-text-secondary">{topOverHalfSentence(view.sector, 'du secteur')}</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
