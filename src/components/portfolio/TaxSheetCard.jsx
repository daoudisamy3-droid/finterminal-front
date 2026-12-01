import { DataUnavailable, LoadingSkeleton } from '../ui';
import DataTable from '../table/DataTable';
import Panel from '../panel/Panel';
import { useTaxSheet } from '../../hooks/useTaxSheet';
import { taxSheetView } from '../../utils/taxSheet';

const left = (key, label, render) => ({ key, label, align: 'left', render });
const ticker = left('ticker', 'Titre', (row) => (
  <span className="font-mono text-text-primary font-semibold">{row.ticker}</span>
));

const SCHEDULE_COLUMNS = [
  ticker,
  { key: 'exDate', label: 'Détaché le', align: 'right' },
  { key: 'paidOn', label: 'Encaissé le', align: 'right' },
  {
    key: 'dueOn',
    label: 'Date 2778-DIV',
    align: 'right',
    render: (row) => (
      <div>
        {row.dueOn}
        {row.dueNote && (
          <div className="font-sans text-xxs text-text-tertiary w-40 whitespace-normal ml-auto">
            {row.dueNote}
          </div>
        )}
      </div>
    ),
  },
  { key: 'received', label: 'Reçu saisi', align: 'right' },
  { key: 'expected', label: 'Brut attendu', align: 'right' },
];

const LEVY_COLUMNS = [
  ticker,
  { key: 'paidOn', label: 'Encaissé le', align: 'right' },
  { key: 'ratio', label: 'Reçu / brut attendu', align: 'right' },
  left('proof', 'Ce que cela montre', (row) => (
    <div className="font-sans w-64 whitespace-normal">{row.proof}</div>
  )),
];

function Rules({ title, rules }) {
  if (rules.length === 0) return null;
  return (
    <div className="text-xs">
      <div className="text-text-primary mb-1">{title}</div>
      <ul className="divide-y divide-border">
        {rules.map((r) => (
          <li key={r.key} className="py-1.5">
            <div className="text-text-primary">
              {r.label}
              {r.value && <span className="font-mono"> : {r.value}</span>}
              {r.toVerify && <span className="text-text-tertiary"> · à vérifier</span>}
            </div>
            {r.note && <div className="text-text-secondary">{r.note}</div>}
            {r.source && <div className="text-xxs text-text-tertiary">{r.source}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Content({ view }) {
  return (
    <div className="space-y-4" data-testid="tax-sheet">
      <p className="text-xs text-text-secondary">
        Les règles qui concernent ce compte-titres, chacune avec le texte publié qui la dit (lu le{' '}
        {view.sourcesReadOn}). La fiche cite, elle ne choisit rien. Aucun montant d’impôt n’est
        calculé ; ce n’est pas un conseil fiscal.
      </p>
      <Rules title="Ce qu’un texte publié établit" rules={view.established} />
      <Rules title="Ce qui reste à vérifier" rules={view.toVerify} />

      <div className="space-y-1">
        <div className="text-xs text-text-primary">Dates 2778-DIV, sous conditions</div>
        <p className="text-xs text-text-secondary">
          Ces dates (le 15 du mois qui suit un paiement saisi) dépendent de points non vérifiés :{' '}
          {view.conditions.join(' ; ')}. Elles ne disent ni qu’une déclaration est due, ni qu’une
          est manquée.
          {!view.weekendHandled && ' Le report d’un week-end ou d’un jour férié n’est pas pris en compte.'}
        </p>
        {view.schedule.length > 0 ? (
          <DataTable columns={SCHEDULE_COLUMNS} rows={view.schedule} compact />
        ) : (
          <p className="text-xs text-text-secondary">Aucun dividende à lister.</p>
        )}
        {view.unchecked.length > 0 && (
          <p className="text-xs text-text-secondary">
            Détachements non vérifiés (source muette) : {view.unchecked.join(', ')}.
          </p>
        )}
      </div>

      <div className="space-y-1">
        <div className="text-xs text-text-primary">Un prélèvement français a-t-il été retenu ?</div>
        {view.judged.length > 0 ? (
          <>
            <p className="text-xs text-text-secondary">
              Un reçu au-dessus de {view.threshold} du brut attendu montre qu’aucun prélèvement
              français n’a été retenu : {view.proving ?? '—'} versement(s) sur {view.judgedCount} le
              montrent. En dessous, rien n’est prouvé. Ce n’est pas une conclusion sur le statut du
              courtier.
            </p>
            <DataTable columns={LEVY_COLUMNS} rows={view.judged} compact />
          </>
        ) : (
          <p className="text-xs text-text-secondary">Aucun versement rapproché à examiner.</p>
        )}
      </div>
      <p className="text-xxs text-text-tertiary">Calculé le {view.asOf}.</p>
    </div>
  );
}

/** Portefeuille › Fiscalité (F54) : la fiche du compte et ses dates. Lecture seule. */
export default function TaxSheetCard() {
  const query = useTaxSheet();
  const view = taxSheetView(query.data, { isLoading: query.isLoading, isError: query.isError });

  return (
    <Panel title="Fiche du compte et dates 2778-DIV">
      {view.state === 'loading' && <LoadingSkeleton className="h-40" />}
      {view.state === 'failed' && <DataUnavailable reason="Impossible de charger la fiche fiscale" />}
      {view.state === 'malformed' && <DataUnavailable reason="Réponse de la fiche fiscale illisible" />}
      {view.state === 'ready' && <Content view={view} />}
    </Panel>
  );
}
