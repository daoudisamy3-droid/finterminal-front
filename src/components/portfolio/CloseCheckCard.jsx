import { DataUnavailable, LoadingSkeleton } from '../ui';
import DataTable from '../table/DataTable';
import Panel from '../panel/Panel';
import { useCloseCheck } from '../../hooks/useCloseCheck';
import { closeCheckView, plural } from '../../utils/closeCheck';

const ticker = {
  key: 'ticker',
  label: 'Titre',
  align: 'left',
  render: (row) => <span className="font-mono text-text-primary font-semibold">{row.ticker}</span>,
};

// Aucune teinte : un écart n'est ni bon ni mauvais, et une ligne non vérifiée
// n'est pas une alerte. Le texte dit l'état.
const LINE_COLUMNS = [
  ticker,
  {
    key: 'status',
    label: 'État',
    align: 'left',
    sortable: false,
    render: (row) => (
      <div className="font-sans whitespace-normal">
        <div className={row.checked ? 'text-text-primary' : 'text-text-secondary'}>{row.status}</div>
        {row.reason && <div className="text-xxs text-text-tertiary w-56">{row.reason}</div>}
      </div>
    ),
  },
  { key: 'compared', label: 'Séances comparées', align: 'right', sortable: false },
  { key: 'maxGap', label: 'Écart maximal', align: 'right', sortable: false },
  { key: 'flagged', label: 'Séances signalées', align: 'right', sortable: false },
];

// Les cours sont nus : la réponse ne porte pas leur devise.
const FLAGGED_COLUMNS = [
  ticker,
  { key: 'session', label: 'Séance', align: 'right' },
  { key: 'reference', label: 'Cours de référence', align: 'right' },
  { key: 'second', label: 'Cours de la seconde source', align: 'right' },
  { key: 'gap', label: 'Écart', align: 'right' },
];

function Content({ view }) {
  const reference = view.referenceName ?? 'la source de référence';
  const second = view.secondSourceName ?? 'une seconde source';
  return (
    <div className="space-y-3" data-testid="cours-verifies">
      <p className="text-xs text-text-secondary">
        Les cours de clôture qui valorisent les lignes ouvertes ({reference}) comparés à ceux de{' '}
        {second}
        {view.windowSessions && <> sur les {view.windowSessions} dernières séances closes</>}, jusqu’au{' '}
        {view.asOf}.
        {view.tolerance && (
          <>
            {' '}
            Une séance est signalée quand l’écart dépasse {view.tolerance} points de base ({view.tolerancePct} %).
          </>
        )}{' '}
        C’est un contrôle : quand deux cours diffèrent, rien ne dit lequel est le bon, et aucun n’est corrigé.
      </p>
      <p className="text-xs text-text-primary">
        {view.checkedSummary} · {plural(view.flaggedCount, 'séance signalée', 'séances signalées')}
        {view.checkedCount > 0 && view.flaggedCount === 0 && view.tolerance && (
          <span className="text-text-secondary">
            {' '}
            — aucune séance au-delà de {view.tolerance} points de base sur les lignes recoupées
          </span>
        )}
      </p>
      <DataTable columns={LINE_COLUMNS} rows={view.rows} compact />
      {view.rows
        .filter((r) => r.notes.length > 0)
        .map((r) => (
          <ul key={r.ticker} className="text-xxs text-text-tertiary">
            {r.notes.map((n) => (
              <li key={n}>
                <span className="font-mono">{r.ticker}</span> — {n}
              </li>
            ))}
          </ul>
        ))}
      {view.flagged.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs text-text-primary">Séances signalées</div>
          <DataTable columns={FLAGGED_COLUMNS} rows={view.flagged} compact />
          <p className="text-xxs text-text-tertiary">
            Écart rapporté au cours de référence, en points de base (1 pb = 0,01 %).
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Portefeuille › Synthèse (F176) : les clôtures de chaque ligne ouverte
 * recoupées par une seconde source. Lecture seule, aucun verdict.
 * `enabled` : la route ne part que quand le bloc est vu (`LazySection`).
 */
export default function CloseCheckCard({ enabled = true }) {
  const query = useCloseCheck(enabled);
  // `isPending` aussi : tant que le bloc n'est pas vu, la requête est coupée,
  // `isLoading` est faux et `data` absent — ce n'est pas une panne.
  const view = closeCheckView(query.data, {
    isLoading: Boolean(query.isLoading || (query.isPending && !query.isError)),
    isError: query.isError,
  });

  return (
    <Panel title="Cours vérifiés">
      {view.state === 'loading' && <LoadingSkeleton className="h-32" />}
      {view.state === 'failed' && <DataUnavailable reason="Impossible de charger les cours vérifiés" />}
      {view.state === 'malformed' && <DataUnavailable reason="Réponse des cours vérifiés illisible" />}
      {view.state === 'empty' && (
        <p className="text-xs text-text-secondary" data-testid="cours-verifies">
          {view.text}
        </p>
      )}
      {view.state === 'ready' && <Content view={view} />}
    </Panel>
  );
}
