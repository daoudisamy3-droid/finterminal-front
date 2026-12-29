import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useResearchSignal, useResearchSignals } from '../../hooks/useResearchSignals';
import { EMPTY_RS_FILTERS, listParams, listView, RS_UNFILLED, sheetView } from '../../utils/researchSignals';
import {
  rsUnfilledOption,
  RS_COLUMNS_HELP,
  RS_EVIDENCE,
  RS_FAILED,
  RS_KINDS,
  RS_MALFORMED,
  RS_NO_MATCH,
  RS_NO_SHEET,
  RS_SHORT_QUERY,
  RS_TITLE,
  RS_WHAT_IT_IS,
} from './researchSignalsLabels';

/**
 * Catalogue des signaux publiés par la recherche, sur
 * `GET /api/v1/research/signals` et `/signals/{acronym}` (back P18). La preuve
 * de l'article, jamais un avis : ni tri, ni couleur, ni mise en avant.
 * Le signal ouvert vit dans l'adresse (`?signal=Accruals`).
 */
export default function ResearchSignalsSection() {
  const [address, setAddress] = useSearchParams();
  const chosen = address.get('signal');
  const [filters, setFilters] = useState(EMPTY_RS_FILTERS);
  const [typed, setTyped] = useState('');
  const [shortQuery, setShortQuery] = useState(false);
  const [offset, setOffset] = useState(0);
  const [threshold, setThreshold] = useState(3);
  const query = useResearchSignals(listParams(filters, offset, threshold));
  const view = useMemo(() => (query.data ? listView(query.data) : null), [query.data]);

  const apply = (change) => {
    setFilters((f) => ({ ...f, ...change }));
    setOffset(0);
    if (view?.threshold != null) setThreshold(view.threshold);
  };
  const open = (acronym) => setAddress(acronym ? { signal: acronym } : {}, { replace: true });

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-base font-semibold">{RS_TITLE}</h2>
        <p className="text-sm text-text-secondary mt-2 border border-border rounded-card bg-bg-card p-3">{RS_WHAT_IT_IS}</p>
      </header>

      {chosen && <Sheet acronym={chosen} onClose={() => open(null)} />}

      {query.isLoading && <LoadingSkeleton />}
      {query.isError && <DataUnavailable reason={RS_FAILED} />}
      {view?.state === 'unavailable' && <DataUnavailable reason={view.reason} />}
      {view?.state === 'malformed' && <DataUnavailable reason={RS_MALFORMED} />}

      {view?.state === 'ready' && (
        <>
          <Summary view={view} />

          <form
            className="bg-bg-card border border-border rounded-card p-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const q = typed.trim();
              setShortQuery(q.length === 1);
              if (q.length !== 1) apply({ q });
            }}
          >
            <div className="flex flex-wrap gap-2">
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                aria-label="Chercher un signal"
                placeholder="accruals, momentum, Sloan…"
                maxLength={80}
                className={`${INPUT} flex-1 min-w-[180px]`}
              />
              <button type="submit" className={BUTTON}>
                Chercher
              </button>
            </div>
            {shortQuery && <p className="text-xs text-text-primary">{RS_SHORT_QUERY}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Choice label="Type" value={filters.kind} onChange={(kind) => apply({ kind })} all="Tous les types" options={view.options.kinds} table={RS_KINDS} unfilled={view.unfilled.kinds} />
              <Choice label="Preuve dans l’article" value={filters.evidence} onChange={(evidence) => apply({ evidence })} all="Toute preuve" options={view.options.evidence} table={RS_EVIDENCE} unfilled={view.unfilled.evidence} />
              <Choice label="Catégorie économique" value={filters.category} onChange={(category) => apply({ category })} all="Toutes les catégories" options={view.options.categories} unfilled={view.unfilled.categories} />
              <Choice label="Données utilisées" value={filters.data} onChange={(data) => apply({ data })} all="Toutes les données" options={view.options.data} unfilled={view.unfilled.data} />
              {view.threshold != null && (
                <label className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <input type="checkbox" checked={filters.strict} onChange={(e) => apply({ strict: e.target.checked })} />
                  t publié d’au moins {view.threshold}
                </label>
              )}
            </div>
          </form>

          <p className="text-[11px] text-text-secondary">{RS_COLUMNS_HELP}</p>

          {view.matches === 0 ? (
            <DataUnavailable reason={RS_NO_MATCH} />
          ) : (
            <>
              <ul className="border border-border rounded-card bg-bg-card divide-y divide-border" aria-label="Signaux">
                {view.rows.map((r) => (
                  <Row key={r.acronym} r={r} onOpen={() => open(r.acronym)} />
                ))}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                <span>
                  {view.offset + 1} à {view.offset + view.served} sur {view.matches}
                </span>
                <div className="flex gap-2">
                  <button type="button" className={BUTTON} disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))}>
                    Précédents
                  </button>
                  <button type="button" className={BUTTON} disabled={!view.truncated} onClick={() => setOffset(offset + 50)}>
                    Suivants
                  </button>
                </div>
              </div>
            </>
          )}

          <Provenance view={view} />
        </>
      )}
    </section>
  );
}

const INPUT = 'bg-bg border border-border rounded-btn px-3 py-2 text-sm';
const BUTTON = 'border border-border rounded-btn px-3 py-1.5 text-sm hover:bg-bg-hover disabled:opacity-40';

function Choice({ label, value, onChange, all, options, table = {}, unfilled = null }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="bg-bg border border-border rounded-btn px-2 py-1.5 text-xs max-w-full">
      <option value="">{all}</option>
      {options.map((code) => (
        <option key={code} value={code}>
          {table[code] ?? code}
        </option>
      ))}
      {unfilled != null && (
        // Compté par le back, refusé par son filtre : montré, jamais choisi (Z2-12).
        <option value={RS_UNFILLED} disabled>
          {rsUnfilledOption(unfilled)}
        </option>
      )}
    </select>
  );
}

function Summary({ view }) {
  return (
    <div className="text-sm text-text-secondary space-y-1">
      <p>
        <span className="font-mono font-tabular text-text-primary">{view.total ?? '—'}</span> signaux :{' '}
        {view.byKind.map((k) => `${k.label} ${k.n}`).join(' · ')}.
      </p>
      <p>
        {view.withTStat ?? '—'} publient un t ; {view.atLeast196 ?? '—'} atteignent 1,96 et {view.atLeastThreshold ?? '—'} atteignent{' '}
        {view.threshold ?? '—'}.
      </p>
      {view.meaning && <p className="text-text-primary">{view.meaning}</p>}
      {view.multipleTesting && <p className="text-xs">{view.multipleTesting}</p>}
    </div>
  );
}

function Row({ r, onOpen }) {
  return (
    <li className="p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <button type="button" onClick={onOpen} className="text-sm text-left underline decoration-border underline-offset-2" aria-label={`Ouvrir la fiche ${r.acronym}`}>
          <span lang="en">{r.description ?? r.acronym}</span>
        </button>
        <span className="text-xs font-mono font-tabular">
          {r.returnText} · t {r.tStatText}
        </span>
      </div>
      <p className="text-[11px] text-text-secondary mt-1">
        {[r.reference, r.sample && `échantillon ${r.sample}`, r.kind, r.evidence && `preuve ${r.evidence}`].filter(Boolean).join(' · ')}
      </p>
    </li>
  );
}

function Sheet({ acronym, onClose }) {
  const query = useResearchSignal(acronym);
  const view = useMemo(() => (query.data ? sheetView(query.data) : null), [query.data]);
  return (
    <article className="border border-border rounded-card bg-bg-card p-4 space-y-3" aria-label={`Fiche ${acronym}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold" lang="en">
          {view?.state === 'ready' ? (view.description ?? acronym) : acronym}
        </h3>
        <button type="button" onClick={onClose} className={BUTTON}>
          Fermer
        </button>
      </div>
      {query.isLoading && <LoadingSkeleton />}
      {query.isError && <DataUnavailable reason={RS_FAILED} />}
      {view?.state === 'unavailable' && <DataUnavailable reason={view.reason} />}
      {view?.state === 'unknown' && <DataUnavailable reason={RS_NO_SHEET} />}
      {view?.state === 'malformed' && <DataUnavailable reason={RS_MALFORMED} />}
      {view?.state === 'ready' && <SheetBody view={view} />}
    </article>
  );
}

function SheetBody({ view }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-text-secondary">
        {[view.reference, view.sample && `échantillon ${view.sample}`, view.kind].filter(Boolean).join(' · ')}
      </p>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Fact label="Rendement annoncé" value={view.returnText} />
        <Fact
          label="t annoncé"
          value={view.tStatText}
          note={view.atLeast === null || view.threshold == null ? null : view.atLeast ? `au moins ${view.threshold}` : `sous ${view.threshold}`}
        />
        <Fact label="Preuve dans l’article" value={view.evidence ?? '—'} note={view.evidenceCode} />
      </dl>
      {view.meaning && <p className="text-xs text-text-secondary">{view.meaning}</p>}
      <Text title="Définition (en anglais)" text={view.definition} />
      <Text title="Résumé de la preuve (en anglais)" text={view.summaryText} />
      <Text title="Notes des auteurs du catalogue (en anglais)" text={view.notes} />
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        {view.construction.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-t border-border py-1 text-xs">
            <dt className="text-text-secondary">{label}</dt>
            <dd className="font-mono text-right break-all">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Fact({ label, value, note }) {
  return (
    <div>
      <dt className="text-[11px] text-text-secondary">{label}</dt>
      <dd className="font-mono font-tabular">{value}</dd>
      {note && <dd className="text-[11px] text-text-secondary">{note}</dd>}
    </div>
  );
}

function Text({ title, text }) {
  if (!text) return null;
  return (
    <div>
      <h4 className="text-[11px] text-text-secondary">{title}</h4>
      <p className="text-xs leading-relaxed" lang="en">
        {text}
      </p>
    </div>
  );
}

function Provenance({ view }) {
  return (
    <p className="text-[11px] text-text-tertiary">
      {view.attribution}
      {view.datasetDate && ` Jeu mis à jour le ${view.datasetDate}.`}
      {view.sourcePage && (
        <>
          {' '}
          <a href={view.sourcePage} target="_blank" rel="noopener noreferrer" className="underline">
            Page du jeu
          </a>
        </>
      )}
    </p>
  );
}
