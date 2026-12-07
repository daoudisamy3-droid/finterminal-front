import { DataUnavailable, LoadingSkeleton } from '../ui';
import Panel from '../panel/Panel';
import { usePortfolioRisk } from '../../hooks/usePortfolioRisk';
import { formatDateShort } from '../../utils/date';
import { weightsPricedAtLabel } from './riskLabels';
import { baseCurrencyLabel } from './labels';
import RiskVolatilityBanner from './RiskVolatilityBanner';
import RiskContributionCard from './RiskContributionCard';
import CorrelationMatrix, { hasCorrelation } from './CorrelationMatrix';
import GarchVolatilityTable from './GarchVolatilityTable';
import { accountCurrencyBlock } from './riskViews';
import { riskContributionView } from '../../utils/riskContribution';
import { sessionCloseLines } from '../../utils/sessionClose';
import SessionCloseLines from './SessionCloseLines';

/**
 * Section Risque — mesure, jamais allocation.
 *
 * Quatre états, dans l'ordre maison, avec une nuance : le portefeuille vide
 * (404 `out_of_coverage`) fait DISPARAÎTRE la section au lieu de rendre
 * `<DataUnavailable/>`. Il n'y a rien à mesurer, et le tableau des positions
 * au-dessus dit déjà « Aucune position ouverte » — annoncer une donnée
 * indisponible ici inviterait à attendre un chiffre qui n'a pas lieu d'exister.
 *
 * Un 503 reste une panne, et il ne touche que la section : le reste de la page
 * vit.
 */
export default function RiskSection() {
  const { data, isLoading, isError } = usePortfolioRisk();

  if (isLoading) {
    return (
      <Panel title="Risque">
        <LoadingSkeleton className="h-64" />
      </Panel>
    );
  }

  if (data?.unavailable) return null;

  if (isError || !data) {
    return (
      <Panel title="Risque">
        <DataUnavailable reason="Mesure de risque indisponible" />
      </Panel>
    );
  }

  const { as_of, garch, positions, params, fx, account_currency, garch_measured_in } =
    data;
  const pricedAt = weightsPricedAtLabel(params?.weights_priced_at);

  // Le bloc affiché est celui de la DEVISE DE COMPTE. `portfolio` (USD) reste
  // servi par l'API et n'est plus lu : c'est la vue d'un investisseur en
  // dollars, pas celle du porteur.
  const portfolio = accountCurrencyBlock(data);
  const accountCurrency = baseCurrencyLabel(account_currency);
  // La devise du GARCH vient du champ servi, plus d'une phrase en dur : le back
  // déclare lui-même où il mesure, et le jour où il convertira, l'écran suivra
  // sans qu'on y touche.
  const garchCurrency = baseCurrencyLabel(garch_measured_in);
  // La décomposition vit dans le MÊME payload que la volatilité et la
  // corrélation : aucun appel réseau de plus, et la carte apparaît sous la
  // bannière qui sert le total qu'elle découpe. Une vue nulle (forme
  // antérieure à v7, sans `risk_contribution`) ne rend simplement rien.
  const contribution = riskContributionView(data);

  // Cadre commun (F3-c) : il porte le titre et la vue agrandie, d'où plus de
  // SectionHeader ici. Agrandi, le contenu quitte la page pour le dialogue.
  return (
    <Panel title="Risque">
      <div className="space-y-4">
        <RiskVolatilityBanner portfolio={portfolio} asOf={as_of} />

        {/* SOUS LA DATE QU'ELLE CORRIGE : la bannière date le risque de la
            séance de la clé, une ligne peut s'arrêter avant (F64). */}
        <SessionCloseLines lines={sessionCloseLines(data.session_check)} />

        {/* DIRECTEMENT SOUS LE TOTAL QU'ELLE DÉCOUPE. La bannière au-dessus
            sert la volatilité du bloc ; cette carte dit d'où elle vient, ligne
            par ligne puis sous-jacent par sous-jacent. Les mettre dans l'autre
            ordre ferait lire des parts avant le chiffre dont elles sont les
            parts. */}
        <RiskContributionCard view={contribution} />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* F4-e : la matrice a son propre cadre, donc son « Agrandir » ;
              agrandie, ECharts reprend la hauteur du dialogue (resize). Un
              portefeuille sans matrice servie ne montre aucun cadre vide. */}
          {hasCorrelation(portfolio) ? (
            <Panel title="Matrice de corrélation">
              {({ expanded }) => <CorrelationMatrix portfolio={portfolio} expanded={expanded} />}
            </Panel>
          ) : null}

          <div className="space-y-2">
            <h4 className="text-xxs uppercase tracking-wider text-text-tertiary">
              Volatilité GARCH(1,1) par ligne · horizon H+1
            </h4>
            <GarchVolatilityTable
              garch={garch}
              positions={positions}
              accountCurrency={account_currency}
              params={params}
            />
          </div>
        </div>

        {/* L'honnêteté du back est servie par l'API : elle s'affiche telle
            quelle. La reformuler ferait diverger deux descriptions du même
            compromis. */}
        <div className="text-xxs text-text-tertiary space-y-1 leading-relaxed">
          {/* L'ancienne note disait « mesuré en dollars alors que le
              portefeuille est en euros », et son commentaire annonçait sa
              propre fin : « le jour où le back sert les deux devises de compte,
              c'est le CHIFFRE qui change, pas l'avertissement qui s'ajoute ».
              Ce jour est arrivé avec la forme v5. La note n'a donc pas été
              complétée, elle a été REMPLACÉE — la garder aurait décrit une
              devise qui n'est plus celle des chiffres au-dessus.

              Ce qui reste à dire est plus étroit : la GARCH, elle, n'est pas
              convertie, et c'est le back qui le déclare. */}
          {accountCurrency && (
            <p>
              Volatilités et corrélations mesurées en{' '}
              <strong>{accountCurrency}</strong>, la devise du compte — celle
              dans laquelle le portefeuille au-dessus est valorisé.
            </p>
          )}
          {garchCurrency && (
            <p>
              Le modèle GARCH fait exception : il reste mesuré en{' '}
              <strong>{garchCurrency}</strong>, comme l'API le déclare. Sur une
              ligne cotée hors de cette devise, il porte donc aussi la variation
              du change.
            </p>
          )}
          {pricedAt && (
            <p>
              Poids calculés sur la {pricedAt} ({formatDateShort(as_of)}), pas sur un
              prix en séance.
            </p>
          )}
          {fx?.approximation && (
            <>
              <p>
                Change {fx.pair} — {fx.source} ({fx.series}), {fx.fixing}.
              </p>
              {/* La phrase du back est servie telle quelle, précédée d'une
                  amorce : elle commence en minuscule, et la réécrire ferait
                  diverger deux descriptions du même compromis. */}
              <p>Approximation assumée : {fx.approximation}.</p>
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}
