import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import {
  aggregateSymbol,
  formatCurrency,
  formatPercent,
  formatLargeNumber,
  formatNumber,
} from '../../utils/format';
import { formatDateRelative } from '../../utils/date';
import { LoadingSkeleton, DataUnavailable } from '../ui';

const FLAGS = {
  US: '🇺🇸', 'United States': '🇺🇸',
  DE: '🇩🇪', Germany: '🇩🇪',
  FR: '🇫🇷', France: '🇫🇷',
  GB: '🇬🇧', 'United Kingdom': '🇬🇧',
  JP: '🇯🇵', Japan: '🇯🇵',
  CN: '🇨🇳', China: '🇨🇳',
  CA: '🇨🇦', Canada: '🇨🇦',
  CH: '🇨🇭', Switzerland: '🇨🇭',
};

function CountryFlag({ country }) {
  if (!country) return null;
  return <span>{FLAGS[country] || '🌐'}</span>;
}

export default function TickerHeader({ symbol }) {
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
  } = useTickerProfile(symbol);
  const {
    data: quote,
    isLoading: quoteLoading,
    isError: quoteError,
  } = useTickerQuote(symbol);

  if (profileLoading || quoteLoading) {
    return (
      <header className="h-[120px] bg-bg border-b border-border px-6 flex items-center sticky top-12 z-10 shrink-0">
        <LoadingSkeleton className="h-16 w-full" />
      </header>
    );
  }

  if (profileError && quoteError) {
    return (
      <header className="h-[120px] bg-bg border-b border-border px-6 flex items-center sticky top-12 z-10 shrink-0">
        <DataUnavailable reason="Impossible de charger les données du ticker" />
      </header>
    );
  }

  const isPositive = (quote?.change ?? 0) >= 0;
  const changeColor = isPositive ? 'text-semantic-positive' : 'text-semantic-negative';
  /**
   * LA DEVISE SERVIE, TELLE QUELLE — PAS DE DOLLAR PAR DÉFAUT.
   *
   * Deux défauts vivaient sur cette ligne, et RIO.L les montrait tous les deux :
   * elle cote en **GBp** (pence sterling), et l'en-tête affichait
   * « $ 7 327,00 ». `GBp` n'est pas `GBP` — 7 327 GBp = 73,27 GBP — donc le
   * symbole était faux ET l'ordre de grandeur avec lui.
   *
   * 1. `|| 'USD'` transformait une devise ABSENTE en dollar avant même que le
   *    formateur la voie. Une devise qu'on n'a pas n'est pas le dollar : sans
   *    elle, le montant sort nu.
   * 2. `cashSymbol` était un ternaire qui recopiait, en moins juste, la table de
   *    `formatCurrency` : il rendait « $ » pour le yen là où `formatCurrency`
   *    rendait « ¥ ». Le prix et la capitalisation du même en-tête pouvaient
   *    donc nommer deux devises différentes. Les deux lisent maintenant la même
   *    table, dans `format.js`.
   *
   * Ici la devise du profil est la BONNE pour le PRIX : la variation et les
   * bornes 52 semaines sont, comme lui, en devise de COTATION. Ce n'est pas vrai
   * partout — les comptes publiés ont leur propre devise, et la capitalisation
   * n'a même pas l'unité du prix (cf. `aggregateSymbol` juste en dessous).
   */
  const currency = profile?.currency ?? null;
  // La CAPITALISATION n'a pas la même unité que le prix sur une cotation en
  // sous-unité : mesuré sur RIO.L, prix en pence et capitalisation en livres.
  // `aggregateSymbol` sort donc sans unité plutôt que d'en affirmer une.
  const cashSymbol = aggregateSymbol(currency);

  return (
    /**
     * LA GRILLE EST RESPONSIVE DEPUIS QUE SES GOUTTIÈRES ONT ÉTÉ MESURÉES.
     *
     * `grid-cols-12 gap-6` inconditionnel débordait la page de **81 px à 400 px
     * de large**, sur TOUS les onglets — la mesure l'attribue entièrement à ce
     * composant (masquer `<main>` laisse 81 px, masquer ce `<header>` laisse 0).
     *
     * La cause n'est pas le contenu, ce sont les GOUTTIÈRES. `grid-cols-12` est
     * `repeat(12, minmax(0, 1fr))` et `gap-6` vaut 30 px ici : **onze
     * gouttières = 330 px**, à réserver avant qu'une seule colonne ne reçoive
     * un pixel. Or la boîte de contenu de l'en-tête ne fait que **255 px** à
     * 400 px de fenêtre (400 − 15 de barre de défilement − 70 de barre latérale
     * − 60 de `px-6`). Les douze pistes s'effondrent donc à **0 px** chacune
     * — mesuré : `grid-template-columns: 0px 0px … 0px` — et les gouttières
     * seules dépassent leur conteneur de 75 px. Le contenu des zones, qui n'a
     * plus aucune piste pour se poser, porte le débordement de la grille à
     * 126 px (`scrollWidth` 381 contre `clientWidth` 255).
     *
     * `minmax(0, 1fr)` protège des colonnes trop LARGES, pas d'une gouttière
     * incompressible : c'est le piège. Une grille de douze colonnes n'a donc
     * de sens qu'au-dessus d'une largeur où 330 px de gouttières sont un
     * détail — d'où le basculement à `lg`, où elle reprend exactement sa forme
     * d'avant. En dessous, deux colonnes et des gouttières de 20 px.
     *
     * La hauteur suit : douze colonnes empilées sur deux ne tiennent pas dans
     * 120 px, donc `min-h` en dessous de `lg` et la hauteur fixe au-dessus.
     */
    <header className="min-h-[120px] lg:h-[120px] bg-bg border-b border-border px-6 py-3 lg:py-0 flex items-center sticky top-12 z-10 shrink-0">
      <div className="w-full grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-12 lg:gap-6 items-center">
        {/* Zone 1 - Identité */}
        <div className="col-span-2 lg:col-span-3 flex items-center gap-3 min-w-0">
          {profile?.image ? (
            <img
              src={profile.image}
              alt={`Logo ${profile.companyName || symbol}`}
              className="w-10 h-10 rounded-btn bg-bg-card object-contain shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <div className="w-10 h-10 rounded-btn bg-bg-card border border-border shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-base font-semibold text-text-primary truncate">
              {profile?.companyName || symbol}
            </div>
            <div className="text-xs text-text-secondary truncate">
              <span className="font-mono font-medium">{symbol}</span>
              {profile?.exchange && <> · {profile.exchange}</>}
              {profile?.country && (
                <>
                  {' '}· <CountryFlag country={profile.country} /> {profile.country}
                </>
              )}
            </div>
            <div className="text-xxs text-text-tertiary truncate">
              {profile?.sector}
              {profile?.industry && <> · {profile.industry}</>}
            </div>
          </div>
        </div>

        {/* Zone 2 - Prix principal */}
        <div className="col-span-2 lg:col-span-4 min-w-0">
          <div className="font-mono text-[28px] lg:text-[38px] font-semibold text-text-primary leading-none font-tabular truncate">
            {formatCurrency(quote?.price, currency)}
          </div>
          <div className={`font-mono text-sm lg:text-base font-medium font-tabular mt-1 break-words ${changeColor}`}>
            {isPositive ? '+' : ''}
            {formatCurrency(quote?.change, currency, 2)}{' '}
            ({formatPercent(quote?.changePercentage, { alreadyPercent: true })})
          </div>
          {quote?.timestamp && (
            <div className="text-[10px] text-text-tertiary mt-0.5">
              Mis à jour {formatDateRelative(new Date(quote.timestamp * 1000))}
            </div>
          )}
        </div>

        {/* Zone 3 - Range 52 semaines + volume */}
        <div className="col-span-2 lg:col-span-3 min-w-0">
          <div className="grid grid-cols-3 gap-2 lg:gap-4 text-center">
            <div>
              <div className="text-xxs uppercase tracking-wider text-text-tertiary">
                Plus bas 52S
              </div>
              <div className="font-mono text-sm text-text-primary font-tabular mt-1">
                {formatCurrency(quote?.yearLow, currency)}
              </div>
            </div>
            <div>
              <div className="text-xxs uppercase tracking-wider text-text-tertiary">
                Plus haut 52S
              </div>
              <div className="font-mono text-sm text-text-primary font-tabular mt-1">
                {formatCurrency(quote?.yearHigh, currency)}
              </div>
            </div>
            <div>
              <div className="text-xxs uppercase tracking-wider text-text-tertiary">
                Volume jour
              </div>
              <div className="font-mono text-sm text-text-primary font-tabular mt-1">
                {formatLargeNumber(quote?.volume, '')}
              </div>
            </div>
          </div>
        </div>

        {/* Zone 4 - KPI flash */}
        <div className="col-span-2 lg:col-span-2 grid grid-cols-2 gap-3 min-w-0">
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">
              Market Cap
            </div>
            <div className="font-mono text-lg font-semibold text-text-primary font-tabular mt-1">
              {formatLargeNumber(quote?.marketCap, cashSymbol)}
            </div>
          </div>
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">
              P/E TTM
            </div>
            <div className="font-mono text-lg font-semibold text-text-primary font-tabular mt-1">
              {quote?.peTtm ? formatNumber(quote.peTtm, 1) : '—'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
