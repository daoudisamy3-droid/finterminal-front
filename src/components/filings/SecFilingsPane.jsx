import { useMemo, useState } from 'react';
import { ExternalLink, FileSearch, Search } from 'lucide-react';
import { DataUnavailable, EmptyState, LoadingSkeleton } from '../ui';
import ScreenerPagination from '../screener/ScreenerPagination';
import { useTickerFilings } from '../../hooks/useTickerFilings';
import { useTickerFilingsSearch } from '../../hooks/useTickerFilingsSearch';
import {
  ALL_FORMS,
  FILINGS_PAGE_SIZE,
  SEARCH_PAGE_SIZE,
  filingsSourceLabel,
  filterByForm,
  paginate,
  searchTotalLabel,
} from '../../utils/filings';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left';

function EdgarLink({ url }) {
  if (!url) return <span className="text-text-tertiary">—</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xxs text-text-secondary hover:text-text-primary transition-colors"
      title="Ouvrir le document sur EDGAR"
    >
      EDGAR
      <ExternalLink size={11} strokeWidth={1.5} />
    </a>
  );
}

// --- La liste -----------------------------------------------------------------

function FilingsList({ view }) {
  const [form, setForm] = useState(ALL_FORMS);
  const [offset, setOffset] = useState(0);

  const filtered = useMemo(() => filterByForm(view.rows, form), [view.rows, form]);
  const page = paginate(filtered, offset, FILINGS_PAGE_SIZE);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <label className="flex items-center gap-2 text-xs text-text-secondary">
          Formulaire
          <select
            value={form}
            onChange={(e) => {
              setForm(e.target.value);
              setOffset(0);
            }}
            className="h-8 px-2 rounded-btn bg-bg border border-border text-xs text-text-primary focus:outline-none focus:border-border-hover"
          >
            <option value={ALL_FORMS}>
              Tous ({formatNumber(view.total, 0)})
            </option>
            {view.forms.map((f) => (
              <option key={f.form} value={f.form}>
                {f.form} ({formatNumber(f.count, 0)})
              </option>
            ))}
          </select>
        </label>
        <span className="text-xxs text-text-tertiary">
          {formatNumber(view.total, 0)} dépôts du {formatDateShort(view.oldest)} au{' '}
          {formatDateShort(view.newest)}
        </span>
      </div>

      <div className="w-full overflow-x-auto border border-border rounded-card">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={HEAD_CLASS}>Dépôt</th>
              <th className={HEAD_CLASS}>Formulaire</th>
              <th className={HEAD_CLASS}>Période</th>
              <th className={HEAD_CLASS}>Description</th>
              <th className={HEAD_CLASS} />
            </tr>
          </thead>
          <tbody>
            {page.items.map((row) => (
              <tr
                key={row.accession}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
              >
                <td className="py-1.5 px-3 font-mono font-tabular text-xs text-text-primary whitespace-nowrap">
                  {formatDateShort(row.filingDate)}
                </td>
                <td className="py-1.5 px-3 font-mono text-xs text-text-primary whitespace-nowrap">
                  {row.form ?? '—'}
                </td>
                <td className="py-1.5 px-3 font-mono font-tabular text-xs text-text-secondary whitespace-nowrap">
                  {formatDateShort(row.reportDate)}
                </td>
                <td className="py-1.5 px-3 text-xs text-text-secondary">
                  {row.description ?? <span className="text-text-tertiary">—</span>}
                  {row.items.length > 0 && (
                    <span className="block text-xxs text-text-tertiary">
                      Rubriques {row.items.join(', ')}
                    </span>
                  )}
                </td>
                <td className="py-1.5 px-3 text-right whitespace-nowrap">
                  <EdgarLink url={row.url} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ScreenerPagination
        total={page.total}
        limit={page.limit}
        offset={page.offset}
        onOffsetChange={setOffset}
      />

      {/* La liste n'est pas l'historique complet, et le dit. */}
      {view.archives && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {formatNumber(view.archives.count, 0)} dépôts plus anciens (
          {formatDateShort(view.archives.from)} – {formatDateShort(view.archives.to)})
          sont rangés par la SEC dans {formatNumber(view.archives.pages, 0)} page
          {view.archives.pages > 1 ? 's' : ''} d’archives, non chargée
          {view.archives.pages > 1 ? 's' : ''} ici.
        </p>
      )}
    </div>
  );
}

// --- La recherche -------------------------------------------------------------

function SearchResults({ symbol, term }) {
  const { data: view, isLoading, isError } = useTickerFilingsSearch(symbol, term);
  const [offset, setOffset] = useState(0);

  if (isLoading) return <LoadingSkeleton className="h-32" />;
  if (view?.state === 'unavailable') return <DataUnavailable reason={view.detail} />;
  if (isError || !view || view.state === 'failed') {
    return <DataUnavailable reason="La recherche n’a pas abouti. Réessaie plus tard." />;
  }
  if (view.state === 'empty') {
    return (
      <EmptyState
        icon={FileSearch}
        title={`Aucun document ne contient « ${term} »`}
        description="La recherche porte sur le texte intégral des dépôts indexés par EDGAR pour cet émetteur."
      />
    );
  }

  const page = paginate(view.rows, offset, SEARCH_PAGE_SIZE);

  return (
    <div className="space-y-3">
      <p className="text-xxs text-text-tertiary">
        {searchTotalLabel(view)} · classés par pertinence, ordre servi par EDGAR
      </p>
      <div className="w-full overflow-x-auto border border-border rounded-card">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={HEAD_CLASS}>Dépôt</th>
              <th className={HEAD_CLASS}>Formulaire</th>
              <th className={HEAD_CLASS}>Document</th>
              <th className={HEAD_CLASS}>Déposants</th>
              <th className={HEAD_CLASS} />
            </tr>
          </thead>
          <tbody>
            {page.items.map((row) => (
              <tr
                key={row.id}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors align-top"
              >
                <td className="py-1.5 px-3 font-mono font-tabular text-xs text-text-primary whitespace-nowrap">
                  {formatDateShort(row.fileDate)}
                </td>
                <td className="py-1.5 px-3 font-mono text-xs text-text-primary whitespace-nowrap">
                  {row.form ?? '—'}
                </td>
                <td className="py-1.5 px-3 text-xs text-text-secondary">
                  {row.fileType ?? row.description ?? (
                    <span className="text-text-tertiary">document principal</span>
                  )}
                  {row.fileType && row.description && row.description !== row.fileType && (
                    <span className="block text-xxs text-text-tertiary">{row.description}</span>
                  )}
                </td>
                <td className="py-1.5 px-3 text-xxs text-text-tertiary">
                  {row.names.length > 0 ? row.names.join(' · ') : '—'}
                </td>
                <td className="py-1.5 px-3 text-right whitespace-nowrap">
                  <EdgarLink url={row.url} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ScreenerPagination
        total={page.total}
        limit={page.limit}
        offset={page.offset}
        onOffsetChange={setOffset}
      />
    </div>
  );
}

function FilingsSearch({ symbol }) {
  const [draft, setDraft] = useState('');
  const [term, setTerm] = useState('');

  function submit(event) {
    event.preventDefault();
    setTerm(draft.trim());
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            size={14}
            strokeWidth={1.5}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary"
          />
          <input
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Rechercher dans le texte des dépôts (ex. un nom, un produit, un risque)"
            className="w-full h-[34px] pl-8 pr-3 rounded-btn bg-bg border border-border text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-border-hover"
          />
        </div>
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-[34px] px-3 rounded-btn border border-border text-sm text-text-primary hover:border-border-hover hover:bg-bg-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Rechercher
        </button>
      </form>
      {/* `key` : un nouveau terme repart de la première page. */}
      {term && <SearchResults key={term} symbol={symbol} term={term} />}
    </div>
  );
}

// --- Le panneau ---------------------------------------------------------------

function Card({ title, aside, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        {aside && <span className="text-xxs text-text-tertiary">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

export default function SecFilingsPane({ symbol }) {
  const { data: view, isLoading, isError } = useTickerFilings(symbol);

  if (isLoading) {
    return (
      <Card title="Dépôts SEC">
        <LoadingSkeleton className="h-64" />
      </Card>
    );
  }
  // Hors couverture AVANT l'erreur. La recherche n'est pas proposée : elle
  // passe par la même gate et rendrait la même réponse.
  if (view?.state === 'unavailable') {
    return (
      <Card title="Dépôts SEC">
        <DataUnavailable reason={view.detail} />
      </Card>
    );
  }
  if (isError || !view || view.state === 'failed') {
    return (
      <Card title="Dépôts SEC">
        <DataUnavailable reason="Les dépôts SEC n’ont pas pu être chargés pour ce ticker." />
      </Card>
    );
  }

  const source = filingsSourceLabel(view.source);
  const aside = [view.company, source ? `Source : ${source}` : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-4">
      <Card title="Dépôts SEC" aside={aside}>
        {view.state === 'empty' ? (
          <EmptyState
            icon={FileSearch}
            title="Aucun dépôt récent listé"
            description="L’index EDGAR de cet émetteur ne contient aucun dépôt récent."
          />
        ) : (
          <FilingsList view={view} />
        )}
      </Card>

      <Card
        title="Recherche plein texte"
        aside={source ? `Source : ${source} · index plein texte` : null}
      >
        <FilingsSearch symbol={symbol} />
      </Card>
    </div>
  );
}
