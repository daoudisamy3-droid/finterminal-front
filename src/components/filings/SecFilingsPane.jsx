import { useMemo, useState } from 'react';
import { ExternalLink, FileSearch, Search } from 'lucide-react';
import { DataUnavailable, EmptyState, LoadingSkeleton } from '../ui';
import ScreenerPagination from '../screener/ScreenerPagination';
import TenkSectionsCard from './TenkSectionsCard';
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
import {
  boundedTotalLabel,
  buildSearch,
  emptyText,
  readLine,
  searchKey,
  serverPageLine,
  splitItems,
} from '../../utils/filingsFiltre';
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

function SearchResults({ symbol, search, onServerOffset }) {
  const { data: view, isLoading, isError } = useTickerFilingsSearch(symbol, search);
  const [offset, setOffset] = useState(0);

  if (isLoading) return <LoadingSkeleton className="h-32" />;
  if (view?.state === 'unavailable') return <DataUnavailable reason={view.detail} />;
  if (isError || !view || view.state === 'failed') {
    return <DataUnavailable reason="La recherche n’a pas abouti. Réessaie plus tard." />;
  }
  const fv = view.filter;
  if (view.state === 'empty') {
    // Une recherche bornée dit ce qui a été lu ; la phrase seule garde son texte.
    if (fv) {
      const { title, description } = emptyText(fv, {
        items: splitItems(search.items),
        form: search.forms ?? null,
      });
      return <EmptyState icon={FileSearch} title={title} description={description} />;
    }
    return (
      <EmptyState
        icon={FileSearch}
        title={`Aucun document ne contient « ${search.q} »`}
        description="La recherche porte sur le texte intégral des dépôts indexés par EDGAR pour cet émetteur."
      />
    );
  }

  const page = paginate(view.rows, offset, SEARCH_PAGE_SIZE);
  const serverOffset = search.offset ?? 0;
  const hasNext = fv && !fv.byUs && serverOffset + view.returned < view.total;

  return (
    <div className="space-y-3">
      {fv ? (
        <div className="space-y-1">
          <p className="text-xxs text-text-tertiary">
            {boundedTotalLabel(view)}
            {search.q ? ' · ordre servi par EDGAR' : ' · ordre servi par EDGAR, sans classement par pertinence'}
          </p>
          {fv.byUs && (
            <p
              className={`text-xxs ${fv.complete === false ? 'text-semantic-warning' : 'text-text-tertiary'}`}
              role={fv.complete === false ? 'status' : undefined}
            >
              {readLine(fv)}
            </p>
          )}
          {serverPageLine(fv, view.total, view.returned) && (
            <p className="text-xxs text-text-tertiary">
              {serverPageLine(fv, view.total, view.returned)}
            </p>
          )}
        </div>
      ) : (
        <p className="text-xxs text-text-tertiary">
          {searchTotalLabel(view)} · classés par pertinence, ordre servi par EDGAR
        </p>
      )}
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
                  {row.items.length > 0 && (
                    <span className="block text-xxs text-text-tertiary">
                      Rubriques {row.items.join(', ')}
                    </span>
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
      {/* Recherche bornée sans rubrique : la SEC pagine par 100, on suit son ordre. */}
      {fv && !fv.byUs && (serverOffset > 0 || hasNext) && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={serverOffset === 0}
            onClick={() => onServerOffset(Math.max(0, serverOffset - fv.pageSize))}
            className={BUTTON_CLASS}
          >
            100 précédents
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => onServerOffset(serverOffset + fv.pageSize)}
            className={BUTTON_CLASS}
          >
            100 suivants
          </button>
        </div>
      )}
    </div>
  );
}

const FIELD_CLASS =
  'h-[34px] px-2 rounded-btn bg-bg border border-border text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-border-hover';
const BUTTON_CLASS =
  'h-[34px] px-3 rounded-btn border border-border text-sm text-text-primary hover:border-border-hover hover:bg-bg-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

function FilingsSearch({ symbol, forms }) {
  const [draft, setDraft] = useState({ q: '', form: '', item: '', start: '', end: '' });
  const [submitted, setSubmitted] = useState(null);
  const [problem, setProblem] = useState(null);

  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const built = buildSearch(draft);
  const nothing = !draft.q.trim() && !draft.form && !draft.item.trim() && !draft.start && !draft.end;

  function submit(event) {
    event.preventDefault();
    // La règle du back (items → dates, deux dates ou aucune) est dite ici AVANT
    // d'envoyer : une requête refusée en 422 n'apprendrait rien de plus.
    if (!built.ok) {
      setProblem(built.reason);
      return;
    }
    setProblem(null);
    setSubmitted(built.params);
  }

  return (
    <div className="space-y-3">
      <form onSubmit={submit} className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              size={14}
              strokeWidth={1.5}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary"
            />
            <input
              type="search"
              value={draft.q}
              onChange={set('q')}
              placeholder="Rechercher dans le texte des dépôts (ex. un nom, un produit, un risque)"
              aria-label="Phrase à chercher"
              className={`${FIELD_CLASS} w-full pl-8 pr-3`}
            />
          </div>
          <button type="submit" disabled={nothing} className={BUTTON_CLASS}>
            Rechercher
          </button>
        </div>
        <div className="flex items-end gap-3 flex-wrap">
          <label className="flex flex-col gap-1 text-xxs text-text-tertiary">
            Formulaire
            <select value={draft.form} onChange={set('form')} className={FIELD_CLASS}>
              <option value="">Tous</option>
              {forms.map((f) => (
                <option key={f.form} value={f.form}>
                  {f.form}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xxs text-text-tertiary">
            Rubrique d’un 8-K
            <input
              type="text"
              value={draft.item}
              onChange={set('item')}
              placeholder="ex. 5.02"
              inputMode="decimal"
              className={`${FIELD_CLASS} w-28 font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1 text-xxs text-text-tertiary">
            Du
            <input type="date" value={draft.start} onChange={set('start')} className={FIELD_CLASS} />
          </label>
          <label className="flex flex-col gap-1 text-xxs text-text-tertiary">
            Au
            <input type="date" value={draft.end} onChange={set('end')} className={FIELD_CLASS} />
          </label>
        </div>
        <p className="text-xxs text-text-tertiary leading-relaxed">
          La phrase est facultative dès qu’un formulaire ou deux dates sont posés. Une rubrique
          (plusieurs possibles, séparées par une virgule) exige les deux dates : la SEC ne filtre
          pas par rubrique, FinTerminal lit donc tous les dépôts de la période.
        </p>
        {problem && (
          <p className="text-xs text-semantic-warning" role="alert">
            {problem}
          </p>
        )}
      </form>
      {/* `key` : une nouvelle recherche repart de la première page. */}
      {submitted && (
        <SearchResults
          key={searchKey(submitted)}
          symbol={symbol}
          search={submitted}
          onServerOffset={(offset) => {
            const next = { ...submitted };
            if (offset > 0) next.offset = offset;
            else delete next.offset;
            setSubmitted(next);
          }}
        />
      )}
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

// Le volume des sections du 10-K a sa propre requête, au-dessus : il reste
// quand la liste des dépôts tombe, et l'inverse.
export default function SecFilingsPane({ symbol }) {
  return (
    <div className="space-y-4">
      <TenkSectionsCard symbol={symbol} />
      <FilingsPanels symbol={symbol} />
    </div>
  );
}

function FilingsPanels({ symbol }) {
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
        <FilingsSearch symbol={symbol} forms={view.forms} />
      </Card>
    </div>
  );
}
