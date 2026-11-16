import { Briefcase } from 'lucide-react';

import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import { LoadingSkeleton } from '../components/ui';
import {
  FUND_JOURNAL_EMPTY,
  FUND_NOT_A_PORTFOLIO,
  FUND_PAGE_TITLE,
  FUND_STATES,
} from '../components/fund/fundLabels';
import { useFundBook, useFundProposals, useFundScorecard } from '../hooks/useFundBook';
import { proposalsView } from '../utils/fundProposals';
import {
  FUND_EMPTY,
  FUND_FAILED,
  FUND_MALFORMED,
  FUND_PENDING,
  FUND_READY,
  FUND_UNREACHABLE,
  bookView,
  scorecardView,
} from '../utils/fundBook';

/**
 * Page « Fonds » — le livre FICTIF de l'équipe et son tableau de bord.
 *
 * Trois routes du back (`/fund/book`, `/fund/scorecard`, `/fund/proposals`)
 * servies depuis le lot 1 du bloc équipe. Le comité noté viendra dans un autre
 * bloc de cette page.
 *
 * ## Ce que l'écran s'interdit
 *
 * - présenter une ligne comme une position détenue ou une idée à suivre : le
 *   bandeau du haut le dit avant toute ligne ;
 * - additionner quoi que ce soit au portefeuille réel ;
 * - colorer un gain ou une perte : le signe porte le sens, aucune teinte
 *   sémantique, aucune flèche (`check:fund` le vérifie) ;
 * - retrier les postes ou les lignes : l'ordre servi est gardé, un tri par
 *   résultat serait un classement que le back ne fait pas ;
 * - combler un `null` : chaque mesure à seuil dit son compte et son seuil.
 */
export default function FundPage() {
  const book = useFundBook();
  const score = useFundScorecard();
  const journal = useFundProposals();
  const bookV = bookView(book.data, book);
  const scoreV = scorecardView(score.data, score);
  const journalV = proposalsView(journal.data, journal);

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:p-6">
          <div className="max-w-6xl mx-auto space-y-6">
            <header>
              <h1 className="text-[24px] font-semibold tracking-tight">{FUND_PAGE_TITLE}</h1>
              <p className="text-sm text-text-secondary mt-2 border border-border rounded-card bg-bg-card p-3">
                {FUND_NOT_A_PORTFOLIO}
              </p>
            </header>

            <section>
              <h2 className="text-base font-semibold mb-3">Tableau de bord</h2>
              <Scorecard view={scoreV} />
            </section>

            <section>
              <h2 className="text-base font-semibold mb-3">Lignes du livre</h2>
              <Book view={bookV} />
            </section>

            <section>
              <h2 className="text-base font-semibold mb-3">Journal des propositions</h2>
              <Journal view={journalV} />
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
      <Briefcase size={24} strokeWidth={1.2} className="text-text-tertiary mx-auto mb-2" />
      <p className="text-base font-semibold text-text-primary">{title}</p>
      <p className="text-sm text-text-secondary mt-1 max-w-prose mx-auto">{detail}</p>
      {code && <p className="text-xxs font-mono text-text-tertiary mt-3 break-all">{code}</p>}
    </div>
  );
}

/** Les états qui ne sont pas du contenu, dans l'ordre du dépôt. */
function NonContent({ view, emptyState }) {
  if (view.state === FUND_PENDING) return <LoadingSkeleton className="h-32" />;
  if (view.state === FUND_UNREACHABLE)
    return <Refusal {...FUND_STATES.unreachable} code={view.reason} />;
  if (view.state === FUND_FAILED) return <Refusal {...FUND_STATES.failed} />;
  if (view.state === FUND_MALFORMED) return <Refusal {...FUND_STATES.malformed} />;
  if (view.state === FUND_EMPTY && emptyState) return <Refusal {...emptyState} />;
  return null;
}

function Book({ view }) {
  if (view.state !== FUND_READY) {
    return <NonContent view={view} emptyState={FUND_STATES.emptyBook} />;
  }
  const { counts, totals } = view;
  return (
    <div className="space-y-3">
      <div className="bg-bg-card border border-border rounded-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Figure label="Lignes" value={`${counts.lines}`}
          sub={`${counts.open} ouverte(s) · ${counts.pending} en attente · ${counts.closed} soldée(s)`} />
        <Figure label="Valeur des lignes ouvertes" value={totals.value} />
        <Figure label="Coût des lignes ouvertes" value={totals.cost} />
        <Figure label="Écart valeur − coût" value={totals.pnl} />
      </div>
      {view.unpricedNotice && (
        <p className="text-xs text-text-secondary">{view.unpricedNotice}</p>
      )}
      <div className="overflow-x-auto border border-border rounded-card">
        <table className="w-full text-sm">
          <thead className="bg-bg-card text-text-secondary text-xs">
            <tr>
              {['Titre', 'Poste', 'État', 'Conviction', 'Horizon', 'Proposée le', 'Entrée', 'Valeur', 'Coût', 'Écart'].map((h) => (
                <th key={h} className="text-left font-medium px-3 py-2 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.lines.map((line) => (
              <LineRow key={line.key} line={line} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xxs text-text-tertiary">
        Montants en euros, monnaie de compte du livre. Le prix d’entrée est la première clôture qui suit la proposition, dans la devise de cotation du titre.
      </p>
    </div>
  );
}

function LineRow({ line }) {
  return (
    <>
      <tr className="border-t border-border align-top">
        <td className="px-3 py-2 font-mono">{line.symbol}</td>
        <td className="px-3 py-2">{line.role ?? '—'}</td>
        <td className="px-3 py-2">
          {line.statusLabel ?? '—'}
          {line.pendingReason && (
            <span className="block text-xxs text-text-tertiary">{line.pendingReason}</span>
          )}
          {line.exit && (
            <span className="block text-xxs text-text-tertiary">sortie : {line.exit}</span>
          )}
        </td>
        <td className="px-3 py-2 font-mono font-tabular">{line.conviction}</td>
        <td className="px-3 py-2 font-mono font-tabular">{line.horizon}</td>
        <td className="px-3 py-2 font-mono font-tabular">{line.proposedOn}</td>
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{line.entry}</td>
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">
          {line.value}
          {line.lastSession && (
            <span className="block text-xxs text-text-tertiary">au {line.lastSession}</span>
          )}
        </td>
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{line.cost}</td>
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{line.pnl}</td>
      </tr>
      {line.thesis && (
        <tr>
          <td colSpan={10} className="px-3 pb-2 text-xs text-text-secondary">
            Thèse : {line.thesis}
          </td>
        </tr>
      )}
    </>
  );
}

/** Le journal : chaque acte dans l'ordre servi, sa thèse verbatim sous la ligne. */
function Journal({ view }) {
  if (view.state !== FUND_READY) {
    return (
      <div className="space-y-2">
        <NonContent view={view} emptyState={FUND_JOURNAL_EMPTY} />
        {view.writePath && <p className="text-xxs text-text-tertiary">{view.writePath}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {view.window && (
        <p className={`text-xs ${view.truncated ? 'text-text-primary' : 'text-text-secondary'}`}>
          {view.window}
        </p>
      )}
      <div className="overflow-x-auto border border-border rounded-card">
        <table className="w-full text-sm">
          <thead className="bg-bg-card text-text-secondary text-xs">
            <tr>
              {['Inscrite le', 'Titre', 'Poste', 'Acte', 'Conviction', 'Horizon', 'Taille fictive'].map((h) => (
                <th key={h} className="text-left font-medium px-3 py-2 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <ProposalRow key={row.key} row={row} />
            ))}
          </tbody>
        </table>
      </div>
      {view.writePath && <p className="text-xxs text-text-tertiary">{view.writePath}</p>}
    </div>
  );
}

function ProposalRow({ row }) {
  return (
    <>
      <tr className="border-t border-border align-top">
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{row.stamp}</td>
        <td className="px-3 py-2 font-mono">{row.symbol}</td>
        <td className="px-3 py-2">{row.role}</td>
        <td className="px-3 py-2">{row.actionLabel ?? '—'}</td>
        <td className="px-3 py-2 font-mono font-tabular">{row.conviction}</td>
        <td className="px-3 py-2 font-mono font-tabular">{row.horizon}</td>
        <td className="px-3 py-2 font-mono font-tabular whitespace-nowrap">{row.notional}</td>
      </tr>
      {(row.thesis || row.notes) && (
        <tr>
          <td colSpan={7} className="px-3 pb-2 text-xs text-text-secondary">
            {row.thesis && <span className="block">Thèse : {row.thesis}</span>}
            {row.notes && <span className="block text-text-tertiary">Notes : {row.notes}</span>}
          </td>
        </tr>
      )}
    </>
  );
}

function Figure({ label, value, sub }) {
  return (
    <div className="min-w-0">
      <p className="text-xxs uppercase tracking-wider text-text-tertiary">{label}</p>
      <p className="text-lg font-mono font-tabular mt-1">{value}</p>
      {sub && <p className="text-xxs text-text-tertiary mt-0.5">{sub}</p>}
    </div>
  );
}

function MetricTable({ metrics }) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
      {metrics.map((m) => (
        <div key={m.key} className="min-w-0">
          <dt className="text-xs text-text-secondary">{m.label}</dt>
          <dd className="font-mono font-tabular">
            {m.value}
            {m.note && <span className="block text-xxs text-text-tertiary font-sans">{m.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function BookBlock({ book, benchmark }) {
  if (!book) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs text-text-secondary">
        {book.sessions} séance(s) valorisée(s){book.window ? ` ${book.window}` : ''}
        {benchmark ? ` · référence ${benchmark}, lue en prix` : ''}
      </p>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-2">
        <div>
          <dt className="text-xs text-text-secondary">Performance hors flux</dt>
          <dd className="font-mono font-tabular">{book.twr}</dd>
        </div>
        <div>
          <dt className="text-xs text-text-secondary">Plus forte baisse</dt>
          <dd className="font-mono font-tabular">{book.maxDrawdown}</dd>
        </div>
        <div>
          <dt className="text-xs text-text-secondary">Valeur à la dernière séance</dt>
          <dd className="font-mono font-tabular">{book.value}</dd>
        </div>
      </dl>
      <MetricTable metrics={book.regression} />
    </div>
  );
}

function Scorecard({ view }) {
  if (view.state !== FUND_READY && view.state !== FUND_EMPTY) {
    return <NonContent view={view} />;
  }
  const c = view.counts;
  return (
    <div className="space-y-4">
      <div className="bg-bg-card border border-border rounded-card p-4 space-y-4">
        <p className="text-xs text-text-secondary">
          {c.proposals} proposition(s) · {c.positions} ligne(s) · {c.pending} en attente · {c.open} ouverte(s) · {c.closed} soldée(s)
          {view.asOf ? ` — arrêté au ${view.asOf}` : ''}
        </p>
        <p className="text-xs text-text-tertiary">
          Quatre mesures qui ne répondent pas à la même question et ne se fusionnent pas en une note. Sous leur seuil, le serveur ne sert aucun chiffre : c’est la bonne réponse, pas un trou.
        </p>
        <MetricTable metrics={view.metrics} />
        <BookBlock book={view.book} benchmark={view.benchmark} />
      </div>

      {view.roles.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Par poste</h3>
          {view.roles.map((r) => (
            <div key={r.role} className="bg-bg-card border border-border rounded-card p-4 space-y-3">
              <p className="text-sm">
                <span className="font-mono">{r.role}</span>
                <span className="text-xs text-text-secondary">
                  {' '}— {r.counts.proposals} proposition(s), {r.counts.open} ouverte(s), {r.counts.closed} soldée(s), {r.counts.pending} en attente
                </span>
              </p>
              <MetricTable metrics={r.metrics} />
              <BookBlock book={r.book} benchmark={view.benchmark} />
            </div>
          ))}
        </div>
      )}

      {view.caveats.length > 0 && (
        <ul className="text-xxs text-text-tertiary space-y-1 list-disc pl-4">
          {view.caveats.map((c2) => (
            <li key={c2}>{c2}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
