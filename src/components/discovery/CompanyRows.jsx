import { useNavigate } from 'react-router-dom';
import { formatCurrency, formatNumber } from '../../utils/format';
import { formatRatioAsPercent, formatWeight } from '../../utils/marketDiscovery';

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

/**
 * Sociétés phares d'un secteur ou d'une industrie.
 *
 * Deux colonnes de poids, et leurs dénominateurs sont nommés dans l'en-tête :
 * `weight_in_sector` est une part du SECTEUR, `weight_in_market` le produit du
 * précédent par le poids du secteur — exact par construction, CALCULÉ, non
 * publié par la source.
 *
 * Ce qui n'est PAS ici : le `rating` de la source (« Strong Buy »…). C'est un
 * verdict sans date, sans méthode et sans nombre d'analystes, et le back l'a
 * retiré du payload. Le consensus existe ailleurs dans le terminal, daté et
 * compté.
 */
export default function CompanyRows({ rows }) {
  const navigate = useNavigate();
  if (!rows || rows.length === 0) return null;
  const hasMarketWeight = rows.some((row) => typeof row.weight_in_market === 'number');

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            <th className={`text-left ${HEAD_CLASS}`}>Symbole</th>
            <th className={`text-left ${HEAD_CLASS}`}>Nom</th>
            <th
              className={`text-right ${HEAD_CLASS} whitespace-nowrap`}
              title="Part de la capitalisation du secteur"
            >
              Poids secteur
            </th>
            {hasMarketWeight && (
              <th
                className={`text-right ${HEAD_CLASS} whitespace-nowrap`}
                title="Poids dans le secteur × poids du secteur — calculé, non publié par la source"
              >
                Poids marché (calculé)
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.symbol}
              onClick={() => navigate(`/ticker/${row.symbol}`)}
              className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
            >
              <td className="py-2 px-3 font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                {row.symbol}
              </td>
              <td className="py-2 px-3 text-sm text-text-primary truncate max-w-[280px]" title={row.name}>
                {row.name}
              </td>
              <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                {formatWeight(row.weight_in_sector)}
              </td>
              {hasMarketWeight && (
                <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                  {formatWeight(row.weight_in_market)}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Les plus fortes hausses depuis le début d'année, et l'objectif d'analyste
 * RELAYÉ TEL QUEL à côté du dernier cours.
 *
 * Jamais transformé en « potentiel de +26 % » : cet écart serait un verdict
 * fabriqué ici à partir d'un chiffre de tiers. Les deux colonnes sont
 * voisines, l'arithmétique reste au lecteur.
 *
 * **`ytd_return_ratio` est un RATIO, pas un pourcentage** — mesuré : 3,6455
 * sur MaxLinear, soit +364,6 %. Le nom du champ porte l'unité, et
 * `formatRatioAsPercent` est le seul endroit où la conversion a lieu.
 */
function Performance({ title, rows }) {
  const navigate = useNavigate();
  if (!rows || rows.length === 0) return null;
  return (
    <section className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        <p className="text-xxs text-text-tertiary mt-1">
          L’objectif d’analyste est relayé tel qu’il est publié, à côté du
          dernier cours. L’écart entre les deux n’est pas calculé ici.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`text-left ${HEAD_CLASS}`}>Symbole</th>
              <th className={`text-left ${HEAD_CLASS}`}>Nom</th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Depuis le 1ᵉʳ janv.</th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Dernier cours</th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Objectif publié</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.symbol}
                onClick={() => navigate(`/ticker/${row.symbol}`)}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
              >
                <td className="py-2 px-3 font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                  {row.symbol}
                </td>
                <td className="py-2 px-3 text-sm text-text-primary truncate max-w-[200px]" title={row.name}>
                  {row.name}
                </td>
                <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                  {formatRatioAsPercent(row.ytd_return_ratio)}
                </td>
                <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                  {formatCurrency(row.last_price, 'USD')}
                </td>
                <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                  {formatCurrency(row.analyst_target_price, 'USD')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Croissance ATTENDUE — `growth_estimate_ratio`, un RATIO lui aussi.
 *
 * Mesuré : Micron sort à 5,846, soit +584,6 %. Ne pas convertir donnerait
 * « +5,85 % », faux d'un facteur cent — et ce serait le chiffre le plus
 * plausible possible, donc le plus dangereux.
 */
function Growth({ title, rows }) {
  const navigate = useNavigate();
  if (!rows || rows.length === 0) return null;
  return (
    <section className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
        <p className="text-xxs text-text-tertiary mt-1">
          Estimation de la source, relayée telle quelle. Une croissance
          attendue n’est pas une croissance constatée.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`text-left ${HEAD_CLASS}`}>Symbole</th>
              <th className={`text-left ${HEAD_CLASS}`}>Nom</th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Croissance attendue</th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Depuis le 1ᵉʳ janv.</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.symbol}
                onClick={() => navigate(`/ticker/${row.symbol}`)}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
              >
                <td className="py-2 px-3 font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                  {row.symbol}
                </td>
                <td className="py-2 px-3 text-sm text-text-primary truncate max-w-[200px]" title={row.name}>
                  {row.name}
                </td>
                <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                  {formatRatioAsPercent(row.growth_estimate_ratio)}
                </td>
                <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                  {formatRatioAsPercent(row.ytd_return_ratio)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

CompanyRows.Performance = Performance;
CompanyRows.Growth = Growth;

export { formatNumber };
