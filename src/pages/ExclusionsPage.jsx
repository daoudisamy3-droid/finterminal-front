import { useState } from 'react';
import { ShieldBan } from 'lucide-react';

import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import { LoadingSkeleton } from '../components/ui';
import {
  EXCLUSION_REFUSALS,
  EXCLUSION_SOURCES,
  EXCLUSION_STATES,
  EXCLUSIONS_PAGE_TITLE,
  EXCLUSIONS_WHAT_IT_IS,
} from '../components/exclusions/exclusionLabels';
import { useExclusionEntries, useExclusionSources, useExclusionsCheck } from '../hooks/useExclusions';
import {
  EXCL_FAILED,
  EXCL_IDLE,
  EXCL_MALFORMED,
  EXCL_PENDING,
  EXCL_READY,
  EXCL_UNREACHABLE,
  checkView,
  entriesView,
  parseSymbols,
  sourcesView,
} from '../utils/exclusions';

/**
 * Page « Exclusions » — les listes d'exclusion PUBLIÉES par des tiers.
 *
 * Trois routes du back, trois blocs : vérifier des titres (`/exclusions/check`),
 * l'état de chaque source (`/exclusions/sources`), les entrées des listes
 * (`/exclusions`). Logique dans `utils/exclusions.js`.
 *
 * ## Ce que l'écran s'interdit
 *
 * - présenter une ligne comme un avis du terminal ou un statut de conformité
 *   religieuse : le bandeau du haut le dit avant tout bloc ;
 * - lire un « non » sans dire combien de listes l'appuient ;
 * - traduire ou regrouper un motif publié ;
 * - colorer, classer, retrier : l'ordre servi est gardé (`check:exclusions`).
 */
export default function ExclusionsPage() {
  const [input, setInput] = useState('');
  const [asked, setAsked] = useState({ symbols: [], dropped: 0 });
  const check = useExclusionsCheck(asked.symbols);
  const checkV = checkView(check.data, { ...check, idle: asked.symbols.length === 0 });

  const sources = useExclusionSources();
  const sourcesV = sourcesView(sources.data, sources);

  const [source, setSource] = useState('');
  const [qInput, setQInput] = useState('');
  const [q, setQ] = useState('');
  const entries = useExclusionEntries(source || null, q || null);
  const entriesV = entriesView(entries.data, entries, { source, q });

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:p-6">
          <div className="max-w-6xl mx-auto space-y-6">
            <header>
              <h1 className="text-[24px] font-semibold tracking-tight">{EXCLUSIONS_PAGE_TITLE}</h1>
              <p className="text-sm text-text-secondary mt-2 border border-border rounded-card bg-bg-card p-3">
                {EXCLUSIONS_WHAT_IT_IS}
              </p>
            </header>

            <section className="space-y-3">
              <h2 className="text-base font-semibold">Vérifier des titres</h2>
              <form
                className="flex flex-col sm:flex-row gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setAsked(parseSymbols(input));
                }}
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Symboles, ex. : AAPL, MSFT"
                  aria-label="Symboles à vérifier"
                  className="flex-1 min-w-0 bg-bg-card border border-border rounded-btn px-3 py-2 text-sm font-mono"
                />
                <button type="submit" className="border border-border rounded-btn px-4 py-2 text-sm hover:bg-bg-hover">
                  Vérifier
                </button>
              </form>
              {asked.dropped > 0 && (
                <p className="text-xs text-text-primary">
                  {asked.dropped} symbole(s) au-delà des 50 premiers n’ont pas été envoyés : le serveur n’en vérifie que 50 à la fois.
                </p>
              )}
              <Check view={checkV} />
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-semibold">Les sources</h2>
              <Sources view={sourcesV} />
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-semibold">Les entrées des listes</h2>
              <form
                className="flex flex-col sm:flex-row gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setQ(qInput.trim());
                }}
              >
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  aria-label="Source"
                  className="bg-bg-card border border-border rounded-btn px-3 py-2 text-sm"
                >
                  <option value="">Toutes les sources</option>
                  {Object.entries(EXCLUSION_SOURCES).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
                <input
                  value={qInput}
                  onChange={(e) => setQInput(e.target.value)}
                  placeholder="Nom publié contient…"
                  aria-label="Nom publié"
                  className="flex-1 min-w-0 bg-bg-card border border-border rounded-btn px-3 py-2 text-sm"
                />
                <button type="submit" className="border border-border rounded-btn px-4 py-2 text-sm hover:bg-bg-hover">
                  Chercher
                </button>
              </form>
              <Entries view={entriesV} />
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

function Refusal({ title, detail, code }) {
  return (
    <div className="border border-dashed border-border rounded-card p-6 text-center">
      <ShieldBan size={24} strokeWidth={1.2} className="text-text-tertiary mx-auto mb-2" />
      <p className="text-base font-semibold text-text-primary">{title}</p>
      <p className="text-sm text-text-secondary mt-1 max-w-prose mx-auto">{detail}</p>
      {code && <p className="text-xxs font-mono text-text-tertiary mt-3 break-all">{code}</p>}
    </div>
  );
}

/** Les états qui ne sont pas du contenu, dans l'ordre du dépôt. */
function NonContent({ view }) {
  if (view.state === EXCL_PENDING) return <LoadingSkeleton className="h-32" />;
  if (view.state === EXCL_UNREACHABLE) {
    const known = EXCLUSION_REFUSALS[view.reason];
    return known ? <Refusal {...known} /> : <Refusal {...EXCLUSION_REFUSALS.store_unreachable} code={view.reason} />;
  }
  if (view.state === EXCL_FAILED) return <Refusal {...EXCLUSION_STATES.failed} />;
  if (view.state === EXCL_MALFORMED) return <Refusal {...EXCLUSION_STATES.malformed} />;
  return null;
}

function Evidence({ url }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="underline text-text-secondary hover:text-text-primary">
      pièce publiée
    </a>
  );
}

function Check({ view }) {
  if (view.state === EXCL_IDLE) {
    return <p className="text-xs text-text-tertiary">Aucun symbole saisi : rien n’a été vérifié.</p>;
  }
  if (view.state !== EXCL_READY) return <NonContent view={view} />;
  return (
    <div className="space-y-3">
      <p className={`text-sm border border-border rounded-card p-3 ${view.complete ? 'text-text-secondary' : 'text-text-primary'}`}>
        {view.coverage} <span className="text-text-tertiary">Lu le {view.asOf}.</span>
      </p>
      <div className="space-y-2">
        {view.rows.map((row) => (
          <div key={row.symbol} className="bg-bg-card border border-border rounded-card p-3">
            <p className="text-sm">
              <span className="font-mono">{row.symbol}</span>
              <span className="text-text-secondary"> — {row.status ?? '—'}</span>
            </p>
            {row.memberships.length > 0 && (
              <ul className="mt-2 space-y-2">
                {row.memberships.map((m) => (
                  <li key={m.key} className="text-xs border-t border-border pt-2">
                    <p>
                      <span className="text-text-primary">{m.source ?? 'source non répertoriée par l’écran'}</span>
                      <span className="text-text-secondary"> · nom publié : {m.companyName}</span>
                    </p>
                    <p className="text-text-secondary">
                      Motif publié : <span className="text-text-primary">{m.reason ?? '—'}</span>
                    </p>
                    <p className="text-text-tertiary">
                      Rapproché par : {m.method ?? '—'}
                      {m.notes ? ` (${m.notes})` : ''}
                      {m.validatedOn ? ` · confirmé le ${m.validatedOn}` : ''}
                      {m.isin ? ` · ISIN ${m.isin}` : ''}
                    </p>
                    <p className="text-text-tertiary">
                      Liste du {m.listDate} · lue le {m.snapshotDate} · <Evidence url={m.evidenceUrl} />
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      {view.caveats.length > 0 && (
        <ul className="text-xxs text-text-tertiary space-y-1 list-disc pl-4">
          {view.caveats.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      )}
      {view.outOfScope && <p className="text-xxs text-text-tertiary">Statut religieux — {view.outOfScope}.</p>}
    </div>
  );
}

function Sources({ view }) {
  if (view.state !== EXCL_READY) return <NonContent view={view} />;
  return (
    <div className="space-y-3">
      <p className="text-xs text-text-secondary">
        {view.readCount} source(s) lue(s) sur {view.sources.length}.
      </p>
      <div className="overflow-x-auto border border-border rounded-card">
        <table className="w-full text-sm">
          <thead className="bg-bg-card text-text-secondary text-xs">
            <tr>
              {['Source', 'Date de la liste', 'Daté par la source', 'Lue le', 'Entrées', 'Dernier passage'].map((h) => (
                <th key={h} className="text-left font-medium px-3 py-2 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.sources.map((s) => (
              <SourceRow key={s.key} s={s} />
            ))}
          </tbody>
        </table>
      </div>
      {view.twoDates && <p className="text-xxs text-text-tertiary">{view.twoDates}.</p>}
      {view.refused.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-text-secondary">
            {view.refused.length} source(s) écartée(s), avec leur motif
          </summary>
          <ul className="mt-2 space-y-1 text-text-tertiary">
            {view.refused.map((r) => (
              <li key={r.key}>
                <span className="text-text-secondary">{r.label}</span> : {r.reason ?? '—'}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function SourceRow({ s }) {
  return (
    <>
      <tr className="border-t border-border align-top">
        <td className="px-3 py-2">
          {s.url ? (
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.label ?? '—'}</a>
          ) : (
            s.label ?? '—'
          )}
          {s.kind && <span className="block text-xxs text-text-tertiary font-mono">{s.kind}</span>}
        </td>
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{s.listDate}</td>
        <td className="px-3 py-2">{s.datesItsFile}</td>
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{s.snapshotDate}</td>
        <td className="px-3 py-2 font-mono font-tabular">{s.rows}</td>
        <td className="px-3 py-2 text-xs">
          {s.outcome ?? '—'}
          {s.error && <span className="block text-xxs text-text-tertiary font-mono break-all">{s.error}</span>}
        </td>
      </tr>
      {(s.note || s.licence) && (
        <tr>
          <td colSpan={6} className="px-3 pb-2 text-xxs text-text-tertiary">
            {s.note && <span className="block">{s.note}</span>}
            {s.licence && <span className="block">Licence : {s.licence}</span>}
          </td>
        </tr>
      )}
    </>
  );
}

function Entries({ view }) {
  if (view.state !== EXCL_READY) return <NonContent view={view} />;
  return (
    <div className="space-y-3">
      <p className={`text-xs ${view.truncated ? 'text-text-primary' : 'text-text-secondary'}`}>{view.window}</p>
      {view.rows.length > 0 && (
        <div className="overflow-x-auto border border-border rounded-card">
          <table className="w-full text-sm">
            <thead className="bg-bg-card text-text-secondary text-xs">
              <tr>
                {['Nom publié', 'Source', 'Motif publié', 'Liste du', 'Lue le', 'Pièce'].map((h) => (
                  <th key={h} className="text-left font-medium px-3 py-2 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.rows.map((r) => (
                <tr key={r.key} className="border-t border-border align-top">
                  <td className="px-3 py-2">
                    {r.companyName}
                    {r.ids && <span className="block text-xxs text-text-tertiary font-mono">{r.ids}</span>}
                  </td>
                  <td className="px-3 py-2 text-xs">{r.source ?? '—'}</td>
                  <td className="px-3 py-2 text-xs">{r.reason ?? '—'}</td>
                  <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{r.listDate}</td>
                  <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{r.snapshotDate}</td>
                  <td className="px-3 py-2 text-xs"><Evidence url={r.evidenceUrl} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
