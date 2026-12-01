import { DataUnavailable, LoadingSkeleton } from '../ui';
import DataTable from '../table/DataTable';
import Panel from '../panel/Panel';
import { useDividendsByCountry } from '../../hooks/useDividendsByCountry';
import { dividendsByCountryView } from '../../utils/dividendsByCountry';
import { COLUMNS_2047 } from './dividendsByCountryLabels';

const note = (text) => (
  <div className="font-sans text-xxs text-text-tertiary w-40 whitespace-normal ml-auto">{text}</div>
);

// Les cellules à deux étages : la valeur, puis ce qui la qualifie.
const CELLS = {
  country: (row) => (
    <div>
      <div className="font-sans text-text-primary">{row.country}</div>
      {row.countryNote && note(row.countryNote)}
    </div>
  ),
  l203: (row) => (
    <div>
      {row.l203}
      {row.l203Note && note(row.l203Note)}
    </div>
  ),
  l204: (row) => (
    <div>
      {row.l204}
      {row.l204Note && note(row.l204Note)}
    </div>
  ),
  l206: (row) => (
    <div>
      {row.l206}
      {row.l206Note && note(row.l206Note)}
    </div>
  ),
  l207: (row) => (
    <div>
      {row.l207}
      {row.excess && note(`retenue au-delà du crédit : ${row.excess}`)}
    </div>
  ),
};

const columns = [
  {
    key: 'ticker',
    label: 'Titre',
    align: 'left',
    render: (row) => (
      <div className="w-52 whitespace-normal font-sans">
        <div className="font-mono text-text-primary font-semibold">{row.ticker}</div>
        {row.isin && <div className="font-mono text-xxs text-text-tertiary">{row.isin}</div>}
        {[...row.reasons, ...row.caveats].map((text) => (
          <div key={text} className="text-xxs text-text-secondary">
            {text}
          </div>
        ))}
      </div>
    ),
  },
  ...COLUMNS_2047.map((col) => ({ ...col, align: 'right', render: CELLS[col.key] })),
];

function Content({ view }) {
  return (
    <div className="space-y-3" data-testid="dividends-by-country">
      <p className="text-xs text-text-secondary">
        Une ligne par dividende saisi, en euros, au change BCE du jour d’encaissement. Les numéros
        sont ceux du formulaire 2047
        {view.noticeYear && `, taux de la notice des revenus ${view.noticeYear}`}. La ligne 205 est
        un plafond, pas un crédit acquis : le crédit (207) n’existe qu’avec la retenue étrangère
        saisie, jamais devinée en retirant le net du brut. Aucun impôt n’est calculé ; ce n’est pas
        un conseil fiscal.
      </p>
      {view.lines.length > 0 ? (
        <DataTable columns={columns} rows={view.lines} compact />
      ) : (
        <p className="text-xs text-text-secondary">Aucun dividende saisi.</p>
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

/** Portefeuille › Fiscalité (F53) : les dividendes par pays. Lecture seule. */
export default function DividendsByCountryCard() {
  const query = useDividendsByCountry();
  const view = dividendsByCountryView(query.data, {
    isLoading: query.isLoading,
    isError: query.isError,
  });

  return (
    <Panel title="Dividendes par pays (formulaire 2047)">
      {view.state === 'loading' && <LoadingSkeleton className="h-40" />}
      {view.state === 'failed' && (
        <DataUnavailable reason="Impossible de charger les dividendes par pays" />
      )}
      {view.state === 'malformed' && (
        <DataUnavailable reason="Réponse des dividendes par pays illisible" />
      )}
      {view.state === 'ready' && <Content view={view} />}
    </Panel>
  );
}
