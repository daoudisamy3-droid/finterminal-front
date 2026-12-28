import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { useTickerRatios } from '../../hooks/useTickerRatios';
import {
  aggregateSymbol,
  formatCurrency,
  formatSignedCurrency,
  formatPercent,
  formatLargeNumber,
  formatNumber,
} from '../../utils/format';
import { formatDateRelative } from '../../utils/date';
import { previousCloseNotice } from '../../utils/tickerData';
import { accountsCurrencyOf } from '../../utils/accountsCurrency';
import { withheldRatioTitle } from '../../utils/withheldRatios';
import { minorUnitName } from '../coverage/labels';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import YearRangeLine from '../prices/YearRangeLine';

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
  // Le P/E vient de `/ratios`, comme la carte Synthèse : même clé de requête,
  // donc aucun appel de plus sur la Vue d'ensemble. `/quote` n'en sert aucun.
  const {
    data: ratios,
    isLoading: ratiosLoading,
    isError: ratiosError,
  } = useTickerRatios(symbol);

  if (profileLoading || quoteLoading) {
    return (
      <header className="h-[120px] bg-bg border-b border-border px-6 flex items-center shrink-0">
        <LoadingSkeleton className="h-16 w-full" />
      </header>
    );
  }

  if (profileError && quoteError) {
    return (
      <header className="h-[120px] bg-bg border-b border-border px-6 flex items-center shrink-0">
        <DataUnavailable reason="Impossible de charger les données du ticker" />
      </header>
    );
  }

  // Une variation absente n'a ni signe ni couleur : elle s'affichait « +— (—) »
  // en vert.
  const hasChange = quote?.change != null;
  const isPositive = hasChange && quote.change >= 0;
  const changeColor = !hasChange
    ? 'text-text-secondary'
    : isPositive
    ? 'text-semantic-positive'
    : 'text-semantic-negative';
  const changeNotice = previousCloseNotice(quote?.previousCloseCheck);
  const pricedAtRaw = quote?.timestamp
    ? new Date(quote.timestamp * 1000)
    : quote?.pricedAt
      ? new Date(quote.pricedAt)
      : null;
  // Une date illisible ne se lit pas « il y a … » : `formatDistanceToNow` lèverait.
  const pricedAt = pricedAtRaw && Number.isFinite(pricedAtRaw.getTime()) ? pricedAtRaw : null;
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
  // Le nom de la sous-unité, quand la cotation en est une : « 7 327 GBp » ne se
  // lit pas sans savoir que ce sont des pence.
  const unitName = minorUnitName(currency);
  // LA PASTILLE NE S'AFFICHE QUE LORSQU'ELLE LÈVE UNE AMBIGUÏTÉ.
  //
  // Une première version la rendait dès qu'une devise était servie, donc AUSSI
  // sur AAPL — « · USD » sous un cours déjà libellé en dollars. C'était un
  // changement d'écran sur un titre américain, que ce chantier s'est engagé à
  // ne pas toucher, et du bruit : le cours lui-même porte déjà sa devise via
  // `formatCurrency`.
  //
  // La condition reprend celle du back sur `currency_basis.relation` — « affiche
  // ce qui n'est pas l'identité » : une SOUS-UNITÉ (le facteur cent de `GBp`),
  // ou des comptes publiés dans une AUTRE devise que le cours. Mesuré le
  // 2026-09-19 : RIO.L `GBp`/`USD` et NPN.JO `ZAc`/`USD` la rendent, TSCO.L
  // `GBp`/`GBP` la rend pour la sous-unité, ASML.AS `EUR`/`EUR` et 7203.T
  // `JPY`/`JPY` ne la rendent pas — rien à lever —, et AAPL (`USD`, comptes non
  // servis) non plus, donc son en-tête est inchangé au pixel près.
  //
  // F163 : la devise des comptes se lit aussi dans `/ratios` (déjà chargé ici
  // pour le P/E). Un profil FMP n'en sert aucune : sur NVO (cours USD, comptes
  // DKK, mesuré le 2026-12-25) la pastille restait éteinte.
  const accountsCurrency = accountsCurrencyOf(profile, ratios);
  const accountsDiffer = Boolean(accountsCurrency && accountsCurrency !== currency);
  const showCurrencyChip = Boolean(currency) && (Boolean(unitName) || accountsDiffer);
  // La devise des COMPTES n'est pas celle du cours sur 25 des 46 cotations
  // mesurées par le back. L'infobulle la nomme sans encombrer la ligne — le
  // détail complet, avec la relation servie et son facteur, vit sur les onglets
  // Fondamentaux et Qualité, où les montants publiés s'affichent.
  const venueTitle = [
    profile?.exchange ? `Place de cotation : ${profile.exchange}` : null,
    currency ? `Cours en ${currency}${unitName ? ` (${unitName})` : ''}` : null,
    accountsCurrency ? `Comptes publiés en ${accountsCurrency}` : null,
    'Un même émetteur porte souvent plusieurs lignes (RIO et RIO.L), qui ne servent pas les mêmes familles.',
  ]
    .filter(Boolean)
    .join('\n');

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
    <header className="min-h-[120px] lg:h-[120px] bg-bg border-b border-border px-6 py-3 lg:py-0 flex items-center shrink-0">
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
            {/* PLACE ET DEVISE, PARCE QU'UN ÉMETTEUR A PLUSIEURS LIGNES.
                `RIO` et `RIO.L` sont le même émetteur et deux lignes : NYSE en
                USD contre Londres en GBp, et les deux ne servent pas les mêmes
                familles — mesuré, `/fundamentals/long` répond sur les deux mais
                `/dcf` seulement sur la première. La place était déjà là ; la
                DEVISE manquait, et c'est elle qui distingue deux lignes dont le
                symbole ne diffère que d'un suffixe. Le code est écrit tel que
                servi — `GBp` n'est pas `GBP` — avec le nom de la sous-unité
                quand il y en a une, puisque c'est là le facteur cent. */}
            <div className="text-xs text-text-secondary truncate">
              <span className="font-mono font-medium">{symbol}</span>
              {profile?.exchange && <> · {profile.exchange}</>}
              {profile?.country && (
                <>
                  {' '}· <CountryFlag country={profile.country} /> {profile.country}
                </>
              )}
              {showCurrencyChip && (
                <span title={venueTitle}>
                  {' '}·{' '}
                  <span className="font-mono">{currency}</span>
                  {unitName ? ` (${unitName})` : ''}
                  {accountsDiffer && (
                    <>
                      {' '}
                      · comptes en{' '}
                      <span className="font-mono">{accountsCurrency}</span>
                    </>
                  )}
                </span>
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
          {changeNotice ? (
            <div className="text-xs text-text-secondary mt-1">{changeNotice}</div>
          ) : (
            <div className={`font-mono text-sm lg:text-base font-medium font-tabular mt-1 break-words ${changeColor}`}>
              {/* Signe avant le symbole, hausse comme baisse (« -$ 2,18 », plus « $ -2,18 »). */}
              {formatSignedCurrency(quote?.change, currency, 2)}{' '}
              ({formatPercent(quote?.changePercentage, { alreadyPercent: true })})
            </div>
          )}
          {/* La voie yfinance date le cours par `priced_at` (ISO) et ne sert pas
              `timestamp` : la mention disparaissait sur EOG, RIO, NVO… */}
          {pricedAt && (
            <div className="text-[10px] text-text-tertiary mt-0.5">
              Mis à jour {formatDateRelative(pricedAt)}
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
          <YearRangeLine basis={quote?.yearRangeBasis} reason={quote?.yearRangeBasisReason} className="mt-1 text-center" />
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
            {ratiosLoading ? (
              <LoadingSkeleton className="h-6 w-12 mt-1" />
            ) : (
              <div
                className="font-mono text-lg font-semibold text-text-primary font-tabular mt-1"
                title={
                  ratiosError
                    ? 'Ratios injoignables pour le moment'
                    : withheldRatioTitle(ratios, 'peTtm', 'P/E') ??
                      (ratios?.peTtm == null
                    ? 'P/E non servi par la source pour ce titre'
                    : undefined)
                }
              >
                {ratiosError ? '—' : formatNumber(ratios?.peTtm ?? null, 1)}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
