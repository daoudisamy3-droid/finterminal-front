import { useNavigate } from 'react-router-dom';
import { AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { micLabel } from './venues';
import { METRICS, formatFiscalPeriod, formatMetric } from './metricLabels';
import {
  DISCOVERY_METRICS,
  formatDiscoveryValue,
  marketCapStatusLabel,
  piotroskiIsPartial,
  piotroskiLabel,
} from '../../utils/discovery';
import { sicDivisionLabel } from './discoveryLabels';
import { ff48CellView } from '../../utils/famaFrench';
import { FF48_COLUMN, FF48_COLUMN_TITLE } from './famaFrenchLabels';

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

/** Libellé d'une clé de tri, quelle que soit la table dont elle vient. */
function columnLabel(key) {
  return METRICS[key]?.label ?? DISCOVERY_METRICS[key]?.label ?? key;
}

/**
 * En-tête d'une colonne métrique, cliquable.
 *
 * Le tri est TOUJOURS délégué au back : trier côté client ne réordonnerait que
 * la page courante, et donnerait l'illusion d'un classement sur l'univers
 * entier alors qu'il ne porte que sur 50 lignes.
 *
 * **Les clés acceptées sont celles que la route déclare, et rien d'autre.**
 * `/screener` rend un 422 sur une clé inconnue — `sort=symbol` et
 * `sort=market_cap` (la catégorie textuelle) n'existent pas, et
 * `sort=market_cap_usd` est la clé du montant. Elles sont recopiées dans
 * `SORTABLE_KEYS` (discoveryLabels.js) et `check:discovery` compare la liste
 * aux deux dictionnaires du back.
 */
function SortableHead({ metric, sort, order, onSort }) {
  const active = sort === metric;
  return (
    <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
      <button
        type="button"
        onClick={() => onSort(metric)}
        title={
          active
            ? order === 'desc'
              ? 'Trié du plus grand au plus petit — cliquer pour inverser'
              : 'Trié du plus petit au plus grand — cliquer pour retirer le tri'
            : 'Trier sur cette colonne'
        }
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors ${
          active
            ? 'text-text-primary'
            : 'text-text-tertiary hover:text-text-secondary'
        }`}
      >
        {columnLabel(metric)}
        {active &&
          (order === 'desc' ? <ChevronDown size={11} /> : <ChevronUp size={11} />)}
      </button>
    </th>
  );
}

/**
 * Cellule d'une colonne de découverte.
 *
 * Deux nuances que le montant seul ne porte pas :
 *
 * - la **capitalisation** qui manque n'est pas un trou muet. Le back sert
 *   `market_cap_status` pour dire POURQUOI, parce que quatre familles de
 *   calculs ont été refusées pour avoir produit un chiffre faux et plausible
 *   — VIK à 37 561 Md$ ne ressemblait pas à une panne, il ressemblait à une
 *   grosse société, et il arrivait en tête de chaque tri ;
 * - le **Piotroski** s'écrit sur le nombre de critères ÉVALUÉS. Compter un
 *   critère non calculable comme un échec transformerait un trou de données
 *   en jugement défavorable.
 */
function DiscoveryCell({ metric, item }) {
  if (metric === 'market_cap_usd') {
    const value = item.market_cap_usd;
    const reason = marketCapStatusLabel(item.market_cap_status);
    if (value === null || value === undefined) {
      return (
        <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap text-text-tertiary">
          <span className="inline-flex items-center gap-1" title={reason ?? undefined}>
            {reason && <AlertCircle size={10} strokeWidth={1.5} />}—
          </span>
        </td>
      );
    }
    return (
      <td
        className="py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap text-text-primary"
        title={item.price_date ? `cours du ${item.price_date}` : undefined}
      >
        {formatDiscoveryValue(metric, value)}
      </td>
    );
  }

  if (metric === 'piotroski') {
    const partial = piotroskiIsPartial(item.piotroski, item.piotroski_criteria_evaluated);
    return (
      <td
        className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
          item.piotroski === null || item.piotroski === undefined
            ? 'text-text-tertiary'
            : 'text-text-primary'
        }`}
        title={
          partial
            ? `${item.piotroski_criteria_evaluated} critères sur 9 évalués — les autres ne sont pas calculables, ils ne sont pas des échecs`
            : undefined
        }
      >
        {piotroskiLabel(item.piotroski, item.piotroski_criteria_evaluated)}
      </td>
    );
  }

  const value = item[metric];
  const missing = value === null || value === undefined;
  return (
    <td
      className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
        missing ? 'text-text-tertiary' : 'text-text-primary'
      }`}
    >
      {formatDiscoveryValue(metric, value)}
    </td>
  );
}

/**
 * Cellule « Industrie FF48 » : le libellé PUBLIÉ, lu dans la liste servie par
 * le code de la ligne. Une ligne sans industrie porte sa raison au survol
 * (pas de code SIC, ou code hors des industries nommées), jamais un « Other ».
 */
function Ff48Cell({ item, industries }) {
  const cell = ff48CellView(item, industries);
  return (
    <td
      className={`py-2 px-3 text-sm max-w-[220px] truncate ${
        cell.state === 'classified' ? 'text-text-secondary' : 'text-text-tertiary'
      }`}
      title={cell.title}
    >
      {cell.text}
    </td>
  );
}

// `DataTable` (components/table) impose la police mono sur toutes les cellules et
// n'expose pas de clic ligne : on écrit la table à la main, comme HoldersTable
// et IndicesTable. Texte en sans-serif, colonnes courtes en mono tabulaire.
export default function ScreenerTable({
  items,
  metricColumns = [],
  discoveryColumns = [],
  showSicDivision = false,
  showFf48 = false,
  ff48Options = [],
  sort,
  order,
  onSort,
}) {
  const navigate = useNavigate();

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`text-left ${HEAD_CLASS}`}>Symbole</th>
              <th className={`text-left ${HEAD_CLASS}`}>Nom</th>
              <th className={`text-left ${HEAD_CLASS}`}>Secteur</th>
              <th className={`text-left ${HEAD_CLASS}`}>Industrie</th>
              <th
                className={`text-left ${HEAD_CLASS}`}
                title="Étiquette du jeu d'univers — pas un montant"
              >
                Catégorie
              </th>
              <th className={`text-left ${HEAD_CLASS}`}>Place</th>
              {showSicDivision && (
                <th
                  className={`text-left ${HEAD_CLASS}`}
                  title="Division SIC — le classement de la SEC, distinct du secteur GICS approximé"
                >
                  Division SIC
                </th>
              )}
              {showFf48 && (
                <th className={`text-left ${HEAD_CLASS}`} title={FF48_COLUMN_TITLE}>
                  {FF48_COLUMN}
                </th>
              )}
              {discoveryColumns.map((metric) => (
                <SortableHead
                  key={metric}
                  metric={metric}
                  sort={sort}
                  order={order}
                  onSort={onSort}
                />
              ))}
              {metricColumns.map((metric) => (
                <SortableHead
                  key={metric}
                  metric={metric}
                  sort={sort}
                  order={order}
                  onSort={onSort}
                />
              ))}
              {/* Deux lignes comparées peuvent porter des exercices distants de
                  onze mois : 85 % des émetteurs clôturent en décembre, les
                  autres s'étalent sur dix mois. Une infobulle rendrait la
                  comparaison entre lignes impossible — c'est une colonne. */}
              {metricColumns.length > 0 && (
                <th
                  className={`text-right ${HEAD_CLASS} whitespace-nowrap`}
                  title="Clôture de l'exercice dont proviennent les ratios"
                >
                  Exercice
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.symbol}
                onClick={() => navigate(`/ticker/${item.symbol}`)}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
              >
                <td className="py-2 px-3 font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap">
                  {item.symbol}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-primary max-w-[280px] truncate"
                  title={item.name ?? undefined}
                >
                  {item.name ?? '—'}
                </td>
                <td className="py-2 px-3 text-sm text-text-secondary whitespace-nowrap">
                  {item.sector ?? '—'}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-secondary max-w-[220px] truncate"
                  title={item.industry ?? undefined}
                >
                  {item.industry ?? '—'}
                </td>
                <td className="py-2 px-3 font-mono text-[13px] text-text-secondary font-tabular whitespace-nowrap">
                  {item.market_cap ?? '—'}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-secondary whitespace-nowrap"
                  title={item.mic ?? undefined}
                >
                  {micLabel(item.mic)}
                </td>
                {showSicDivision && (
                  <td
                    className="py-2 px-3 text-sm text-text-secondary max-w-[200px] truncate"
                    title={
                      item.sic
                        ? `SIC ${item.sic}${
                            item.sic_description ? ` — ${item.sic_description}` : ''
                          }`
                        : undefined
                    }
                  >
                    {sicDivisionLabel(item.sic_division) ?? '—'}
                  </td>
                )}
                {showFf48 && <Ff48Cell item={item} industries={ff48Options} />}
                {discoveryColumns.map((metric) => (
                  <DiscoveryCell key={metric} metric={metric} item={item} />
                ))}
                {metricColumns.map((metric) => {
                  const value = item[metric];
                  const missing = value === null || value === undefined;
                  return (
                    <td
                      key={metric}
                      className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
                        missing ? 'text-text-tertiary' : 'text-text-primary'
                      }`}
                    >
                      {formatMetric(metric, value)}
                    </td>
                  );
                })}
                {metricColumns.length > 0 && (
                  <td
                    className="py-2 px-3 text-right font-mono text-xs font-tabular text-text-tertiary whitespace-nowrap"
                    title={item.fiscal_period_end ?? undefined}
                  >
                    {formatFiscalPeriod(item.fiscal_period_end)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
