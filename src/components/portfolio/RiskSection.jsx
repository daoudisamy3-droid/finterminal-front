import { SectionHeader, DataUnavailable, LoadingSkeleton } from '../ui';
import { usePortfolioRisk } from '../../hooks/usePortfolioRisk';
import { formatDateShort } from '../../utils/date';
import { weightsPricedAtLabel } from './riskLabels';
import { baseCurrencyLabel } from './labels';
import RiskVolatilityBanner from './RiskVolatilityBanner';
import CorrelationMatrix from './CorrelationMatrix';
import GarchVolatilityTable from './GarchVolatilityTable';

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
      <div>
        <SectionHeader title="Risque" />
        <LoadingSkeleton className="h-64" />
      </div>
    );
  }

  if (data?.unavailable) return null;

  if (isError || !data) {
    return (
      <div>
        <SectionHeader title="Risque" />
        <DataUnavailable reason="Mesure de risque indisponible" />
      </div>
    );
  }

  const { as_of, portfolio, garch, positions, params, fx, base_currency } = data;
  const pricedAt = weightsPricedAtLabel(params?.weights_priced_at);
  const baseCurrency = baseCurrencyLabel(base_currency);

  return (
    <div>
      <SectionHeader title="Risque" />

      <div className="space-y-4">
        <RiskVolatilityBanner portfolio={portfolio} asOf={as_of} />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="text-xxs uppercase tracking-wider text-text-tertiary">
              Matrice de corrélation
            </h4>
            <CorrelationMatrix portfolio={portfolio} />
          </div>

          <div className="space-y-2">
            <h4 className="text-xxs uppercase tracking-wider text-text-tertiary">
              Volatilité GARCH(1,1) par ligne · horizon H+1
            </h4>
            <GarchVolatilityTable
              garch={garch}
              positions={positions}
              portfolio={portfolio}
              params={params}
            />
          </div>
        </div>

        {/* L'honnêteté du back est servie par l'API : elle s'affiche telle
            quelle. La reformuler ferait diverger deux descriptions du même
            compromis. */}
        <div className="text-xxs text-text-tertiary space-y-1 leading-relaxed">
          {/* La page est libellée en euros, cette section mesure en dollars.
              Rien à l'écran ne portait de symbole monétaire, donc rien n'était
              faux — mais les volatilités sont bien celles d'un investisseur en
              dollars. Mesuré : 24,46 % en euros contre 23,88 % en dollars sur
              le portefeuille réel, soit 0,58 point d'écart annualisé.

              La note est PROVISOIRE et le sait : le jour où le back sert les
              deux devises de compte, c'est le chiffre qui change, pas
              l'avertissement qui s'ajoute. */}
          {baseCurrency && (
            <p>
              Volatilités et corrélations mesurées en <strong>{baseCurrency}</strong>,
              alors que le portefeuille au-dessus est valorisé en euros : les
              lignes en euros y portent aussi la variation de l'EUR/USD.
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
    </div>
  );
}
