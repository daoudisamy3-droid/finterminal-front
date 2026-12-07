import { DataUnavailable, LoadingSkeleton } from '../ui';
import DataTable from '../table/DataTable';
import Panel from '../panel/Panel';
import { useCapitalGains } from '../../hooks/useCapitalGains';
import { capitalGainsView } from '../../utils/capitalGains';
import { COLUMNS_2074 } from './capitalGainsLabels';

const columns = [
  {
    key: 'ticker',
    label: 'Titre vendu',
    align: 'left',
    render: (row) => (
      <div className="w-52 whitespace-normal font-sans">
        <div className="font-mono text-text-primary font-semibold">{row.ticker}</div>
        {row.isin && <div className="font-mono text-xxs text-text-tertiary">{row.isin}</div>}
        {row.unavailable && (
          <div className="text-xxs text-text-secondary">{row.unavailable}</div>
        )}
        {row.caveats.map((text) => (
          <div key={text} className="text-xxs text-text-secondary">
            {text}
          </div>
        ))}
      </div>
    ),
  },
  ...COLUMNS_2074.map((col) => ({ ...col, align: 'right' })),
];

function Content({ view }) {
  return (
    <div className="space-y-3" data-testid="capital-gains">
      <p className="text-xs text-text-secondary">
        Une ligne par vente saisie, en euros, au change BCE du jour de chaque opération. Les numéros
        sont ceux du cadre 510 du formulaire 2074. Aucun impôt n’est calculé ; ce n’est pas un
        conseil fiscal.
      </p>
      {view.lines.length > 0 ? (
        <DataTable columns={columns} rows={view.lines} compact />
      ) : (
        <p className="text-xs text-text-secondary">Aucune vente saisie.</p>
      )}
      {view.hasRealizedPnlNote && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {/* F99 : depuis D132, le réalisé de la Synthèse n'est plus au change
              du jour ; l'écart vient du change (BCE ici, celui saisi là-bas)
              et du prix de revient. Mesuré le 07/12 : NVO +0,13 € contre −0,64 €. */}
          Le résultat de la ligne 524 n’est pas le « P&L réalisé (vendues) » de la Synthèse : ici,
          chaque opération est convertie au change BCE de son jour ; là-bas, au change enregistré
          avec l’opération, et le prix de revient est celui du titre, frais compris. L’écart peut
          aller jusqu’au signe. La déclaration suit la 2074 : ce sont les montants de ce tableau.
        </p>
      )}
      {view.toVerify.length > 0 && (
        <div className="text-xs">
          <div className="text-text-primary">À vérifier avant de déclarer</div>
          <ul className="list-disc pl-4 text-text-secondary">
            {view.toVerify.map((item) => (
              <li key={item.key} className="py-0.5">
                {item.note}
                {item.source && <span className="text-text-tertiary"> ({item.source})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xxs text-text-tertiary">Calculé le {view.asOf}.</p>
    </div>
  );
}

/** Portefeuille › Fiscalité (F52) : les ventes au format 2074. Lecture seule. */
export default function CapitalGainsCard() {
  const query = useCapitalGains();
  const view = capitalGainsView(query.data, {
    isLoading: query.isLoading,
    isError: query.isError,
  });

  return (
    <Panel title="Plus-values réalisées (formulaire 2074)">
      {view.state === 'loading' && <LoadingSkeleton className="h-40" />}
      {view.state === 'failed' && <DataUnavailable reason="Impossible de charger les plus-values" />}
      {view.state === 'malformed' && <DataUnavailable reason="Réponse des plus-values illisible" />}
      {view.state === 'ready' && <Content view={view} />}
    </Panel>
  );
}
