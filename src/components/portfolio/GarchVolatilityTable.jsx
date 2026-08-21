import { ExpandableCalc } from '../ui';
import { formatNumber, formatPercent } from '../../utils/format';
import { degradedLabel } from './riskLabels';

const PARAM_DECIMALS = 6;

/**
 * Annualise une volatilité quotidienne avec le facteur SERVI par l'API.
 *
 * `portfolio.volatility_daily_pct_by_ticker` n'est servi qu'en quotidien,
 * alors que la GARCH l'est déjà en annualisé : les comparer demande de
 * ramener les deux à la même échelle, et une table qui mêlerait « par séance »
 * et « annualisé » ne se lirait pas.
 *
 * Le facteur vient de `params.annualization_factor`, pas d'un 252 en dur : la
 * convention appartient au back, qui l'expose précisément pour être appliquée.
 * Elle est d'ailleurs déjà montrée à l'écran, dans le calcul dépliable de
 * chaque ligne.
 */
function annualize(dailyPct, factor) {
  if (dailyPct === null || dailyPct === undefined || !factor) return null;
  return dailyPct * Math.sqrt(factor);
}

/**
 * Volatilité GARCH(1,1) par ligne, horizon H+1.
 *
 * Chaque nombre affiché vient du payload — y compris ceux de la reconstruction.
 * Le front ne recalcule pas `var_h1` : il le remet en scène avec les termes
 * servis, pour qu'un lecteur puisse refaire l'opération à la main.
 *
 * TROIS volatilités par ligne, et l'écart entre elles est le sujet :
 *
 * - **H+1** est CONDITIONNELLE au dernier choc. C'est une prévision à un jour.
 * - **inconditionnelle** est le niveau vers lequel cette prévision converge.
 * - **empirique** est l'écart-type observé, sans modèle.
 *
 * L'inconditionnelle et l'empirique mesurent le même niveau de long terme et
 * doivent donc se ressembler — mesuré sur le portefeuille réel, elles sont à
 * 0,12 à 2,56 point l'une de l'autre. Le H+1, lui, s'en écarte de +1,33 à
 * +10,10 point, et c'est normal : AIXA sort à 63,88 % contre 53,77 %
 * d'empirique parce qu'elle vient d'encaisser un choc.
 *
 * Les afficher côte à côte SANS nommer cette différence inviterait à conclure
 * qu'un des trois est faux. C'est pourquoi la note sous le tableau existe.
 */
function GarchRow({ ticker, block, empiricalAnnualized, factor }) {
  const reason = degradedLabel(block?.degraded_reason);
  const annualized = block?.volatility?.annualized_pct ?? null;
  const isNull = annualized === null || annualized === undefined;
  const unconditional = block?.unconditional_annualized_pct ?? null;

  return (
    <div className="px-4 py-3 space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-mono font-semibold text-text-primary text-sm">
            {ticker}
          </span>
          {!isNull && (
            <span className="text-xxs text-text-tertiary font-sans">
              <span className="font-mono font-tabular">
                {formatNumber(block.sessions_used, 0)}
              </span>{' '}
              séances
            </span>
          )}
        </div>

        {isNull ? (
          // Un bloc nul n'est pas un incident : « — » et la raison en
          // infobulle, jamais un état d'erreur qui inviterait à retenter.
          <span
            className="font-mono font-tabular text-sm text-text-tertiary cursor-help"
            title={reason || undefined}
          >
            —
          </span>
        ) : (
          <div className="flex flex-col items-end">
            <span className="font-mono font-tabular text-sm text-text-primary">
              {formatPercent(annualized, { alreadyPercent: true, withSign: false })}
            </span>
            {/* Les deux repères de lecture du chiffre au-dessus. Le premier
                dit où la prévision converge, le second ce qu'on a réellement
                observé. Chacun sort en « — » si son bloc est nul : une ligne
                dégradée ne doit pas emporter les deux autres colonnes. */}
            <span className="text-xxs text-text-tertiary font-sans normal-case">
              inconditionnelle{' '}
              <span className="font-mono font-tabular">
                {formatPercent(unconditional, {
                  alreadyPercent: true,
                  withSign: false,
                })}
              </span>{' '}
              · empirique{' '}
              <span className="font-mono font-tabular">
                {formatPercent(empiricalAnnualized, {
                  alreadyPercent: true,
                  withSign: false,
                })}
              </span>
            </span>
          </div>
        )}
      </div>

      {!isNull && (
        <ExpandableCalc
          label="ω, α, β et reconstruction de la variance H+1"
          terms={[
            { label: 'ω (constante)', value: formatNumber(block.omega, PARAM_DECIMALS) },
            { label: 'α (choc)', value: formatNumber(block.alpha, PARAM_DECIMALS) },
            { label: 'β (persistance)', value: formatNumber(block.beta, PARAM_DECIMALS) },
            {
              label: 'α + β',
              value: formatNumber(block.persistence, PARAM_DECIMALS),
              hint: 'Strictement inférieur à 1, sinon le bloc sort en « — »',
            },
            {
              label: 'ε² (dernier choc au carré)',
              value: formatNumber(block.last_shock_squared, PARAM_DECIMALS),
            },
            {
              label: 'σ² (dernière variance conditionnelle)',
              value: formatNumber(block.last_variance, PARAM_DECIMALS),
            },
            { label: 'Séances utilisées', value: formatNumber(block.sessions_used, 0) },
          ]}
          formula={
            `var(H+1) = ω + α·ε² + β·σ² = ${formatNumber(block.omega, PARAM_DECIMALS)}` +
            ` + ${formatNumber(block.alpha, PARAM_DECIMALS)} × ${formatNumber(
              block.last_shock_squared,
              PARAM_DECIMALS
            )}` +
            ` + ${formatNumber(block.beta, PARAM_DECIMALS)} × ${formatNumber(
              block.last_variance,
              PARAM_DECIMALS
            )}` +
            ` = ${formatNumber(block.variance_h1, PARAM_DECIMALS)}`
          }
          result={
            `√${formatNumber(block.variance_h1, PARAM_DECIMALS)} = ` +
            `${formatPercent(block.volatility.daily_pct, {
              alreadyPercent: true,
              withSign: false,
              decimals: 4,
            })} par séance` +
            ` → × √${formatNumber(factor ?? 252, 0)} = ${formatPercent(annualized, {
              alreadyPercent: true,
              withSign: false,
            })} annualisés`
          }
        />
      )}
    </div>
  );
}

export default function GarchVolatilityTable({ garch, positions, portfolio, params }) {
  if (!garch) return null;

  // L'ordre des lignes suit `positions` : c'est l'ordre du portefeuille, et
  // `garch` est un objet indexé par ticker, pas une liste ordonnée.
  const tickers = positions?.length
    ? positions.map((position) => position.ticker)
    : Object.keys(garch);

  const empiricalDaily = portfolio?.volatility_daily_pct_by_ticker ?? {};
  const factor = params?.annualization_factor;
  const intersected = portfolio?.n_sessions ?? null;

  return (
    <div className="space-y-2">
      <div className="bg-bg-card border border-border rounded-card divide-y divide-border">
        {tickers.map((ticker) => (
          <GarchRow
            key={ticker}
            ticker={ticker}
            block={garch[ticker]}
            empiricalAnnualized={annualize(empiricalDaily[ticker], factor)}
            factor={factor}
          />
        ))}
      </div>

      {/* DEUX choses à dire, et aucune n'est optionnelle.
          1. Pourquoi les trois chiffres diffèrent — sans quoi le lecteur
             conclut qu'un des trois est faux.
          2. Qu'ils ne portent pas sur le même échantillon : l'empirique vient
             des séances INTERSECTÉES (toutes lignes présentes le même jour),
             la GARCH de l'historique propre à chaque ligne. Taire l'écart
             d'échantillon ferait passer une différence de périmètre pour une
             différence de méthode. */}
      <p className="text-xxs text-text-tertiary leading-relaxed">
        H+1 est <strong>conditionnelle au dernier choc</strong> ; l'inconditionnelle
        est le niveau vers lequel elle converge, et l'empirique l'écart-type
        observé sans modèle. Les deux dernières mesurent le même long terme et
        se ressemblent ; H+1 s'en écarte après une secousse récente.
        {intersected != null && (
          <>
            {' '}
            L'empirique porte sur les{' '}
            <span className="font-mono font-tabular">
              {formatNumber(intersected, 0)}
            </span>{' '}
            séances communes à toutes les lignes, la GARCH sur l'historique
            propre à chacune — d'où des comptes de séances différents.
          </>
        )}
      </p>
    </div>
  );
}
