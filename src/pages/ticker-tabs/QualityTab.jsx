import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileSearch } from 'lucide-react';
import { useTickerQuality } from '../../hooks/useTickerQuality';
import { DataUnavailable, EmptyState, LoadingSkeleton, TimeframeToggle } from '../../components/ui';
import {
  AltmanBlock,
  BeneishBlock,
  DupontBlock,
  HistoryBlock,
  PiotroskiBlock,
  QualityHeader,
  RoicBlock,
  SloanBlock,
} from '../../components/quality/QualityBlocks';
import { QUALITY_DEFAULT_YEARS, QUALITY_YEAR_OPTIONS } from '../../components/quality/labels';
import ShelfBlock from '../../components/quality/ShelfBlock';
import AuditorBlock from '../../components/quality/AuditorBlock';
import AtmProgramBlock from '../../components/quality/AtmProgramBlock';
import CommentLettersBlock from '../../components/quality/CommentLettersBlock';
import CoverageRefusal from '../../components/coverage/CoverageRefusal';
import { yearDetail } from '../../utils/quality';
import { formatDateShort } from '../../utils/date';

const SELECT_CLASS =
  'h-8 px-2 rounded-btn bg-bg border border-border text-xs text-text-primary focus:outline-none focus:border-border-hover';

const YEAR_LABELS = QUALITY_YEAR_OPTIONS.map((o) => o.label);

/**
 * Onglet Qualité — `/quality` (back PR #103, puis #117).
 *
 * Placé juste après « Fondamentaux » : les scores sont calculés depuis les mêmes
 * séries que `fundamentals/long`, et les deux familles suivent exactement la
 * même couverture.
 *
 * ## IL N'Y A PLUS DE GATE US SUR CETTE FAMILLE
 *
 * La PR #117 du back l'a ouverte hors SEC : `/quality` répond **200** sur toute
 * cotation que la source normalisée couvre. Mesuré en production le 2026-09-19
 * sur ASML.AS, AIXA.DE, RIO.L, 7203.T et NPN.JO — 4 exercices de score chacune,
 * 8 familles de scores sur 9. Le 404 qui reste sur ce chemin est donc un symbole
 * que la SOURCE ne connaît pas, PAS une frontière géographique, et c'est
 * pourquoi le refus rend le `detail` du serveur au lieu d'une phrase maison sur
 * la couverture SEC (cf. `refusalView` dans `utils/nonUsCoverage.js`).
 *
 * Ce qui change hors US, et que l'écran doit dire : 4 à 5 exercices au lieu de
 * 20, aucune date de dépôt ni forme (donc un retraitement est invisible), et une
 * devise de cotation qui n'est pas toujours celle des comptes.
 *
 * Cinq états : chargement → `unavailable` (404 `out_of_coverage` : ce n'est pas
 * un incident) → erreur → `empty` (200 sans exercice) → contenu. Le sélecteur
 * `years` garde l'écran précédent pendant la bascule.
 */
export default function QualityTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const [yearsLabel, setYearsLabel] = useState(
    QUALITY_YEAR_OPTIONS.find((o) => o.years === QUALITY_DEFAULT_YEARS).label
  );
  const years = QUALITY_YEAR_OPTIONS.find((o) => o.label === yearsLabel).years;
  const [selected, setSelected] = useState(null);
  const { data: view, isLoading, isError, isPlaceholderData } = useTickerQuality(upperSymbol, years);

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 space-y-4">
        <LoadingSkeleton className="h-20" />
        <LoadingSkeleton className="h-64" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LoadingSkeleton className="h-48" />
          <LoadingSkeleton className="h-48" />
        </div>
      </div>
    );
  }

  // Le refus dit SA raison. Le cadre maison qui invoquait la couverture SEC est
  // parti : cette famille répond désormais hors US, et le refus qui reste sur ce
  // chemin est un symbole inconnu de la source, pas une frontière.
  if (view?.state === 'unavailable') {
    return (
      <div className="p-4 sm:p-6">
        <CoverageRefusal view={view} title="Qualité fondamentale" />
      </div>
    );
  }

  if (isError || !view) {
    return (
      <div className="p-4 sm:p-6">
        {/* « SEC » ne se nomme plus ici : la source dépend du titre, et deux
            chemins la servent. */}
        <DataUnavailable reason="Les scores de qualité n’ont pas pu être chargés (source ou serveur injoignable). Réessaie plus tard." />
      </div>
    );
  }

  // LE SÉLECTEUR PEUT DEMANDER PLUS QUE CE QUI EXISTE.
  // « 10 ans » sur un payload de 4 exercices ne rend pas dix exercices, et rien
  // ne le disait : le libellé promettait une profondeur que la source ne sert
  // pas. Le plafond réel est dit à côté du sélecteur, et seulement quand il mord.
  //
  // LE PLAFOND EST CELUI DES EXERCICES DE SCORE, PAS CELUI DES ÉTATS.
  // Ces deux compteurs DIVERGENT, et une première version affichait le mauvais :
  // mesuré le 2026-09-19, RIO.L sert 5 exercices d'états
  // (`fundamentals_coverage.depth`, 2021-2025) mais seulement 4 exercices de
  // score (`coverage.years_available`) — plusieurs critères de Piotroski et de
  // Beneish exigent l'exercice précédent, donc le premier état ne produit aucun
  // score. Annoncer « la source n'en sert que 5 » sous un tableau qui en montre
  // 4 aurait fabriqué le tiret manquant qu'on s'interdit. Vérifié sur
  // `years=5` comme sur `years=20` : les deux rendent 4.
  const servedScoreYears = view.depth?.shown ? view.coverage?.available ?? null : null;
  const selectorIsCapped = servedScoreYears !== null && years > servedScoreYears;
  const scoreYearsText =
    servedScoreYears === null
      ? null
      : `${servedScoreYears} exercice${servedScoreYears > 1 ? 's' : ''} de score`;

  const toolbar = (
    <div className={`flex items-center gap-3 flex-wrap ${isPlaceholderData ? 'opacity-60' : ''}`}>
      <span className="text-xs text-text-secondary">Exercices servis</span>
      <TimeframeToggle options={YEAR_LABELS} value={yearsLabel} onChange={setYearsLabel} />
      {selectorIsCapped && (
        <span className="text-xxs text-text-tertiary">
          la source n’en sert que{' '}
          <span className="font-mono font-tabular">{scoreYearsText}</span>
          {view.depth.depthText && (
            <>
              {' '}
              (pour{' '}
              <span className="font-mono font-tabular">{view.depth.depthText}</span> d’états : le
              premier exercice n’a pas d’exercice précédent à comparer)
            </>
          )}{' '}
          : au-delà, le choix ne change rien
        </span>
      )}
    </div>
  );

  if (view.state === 'empty') {
    return (
      <div className="p-4 sm:p-6 space-y-4">
        <QualityHeader view={view} symbol={upperSymbol} />
        {toolbar}
        {/* La cause dépend du chemin : un dépôt annuel côté SEC, des états
            annuels côté source normalisée. Nommer le premier sur le second
            annoncerait un dépôt qui n'existe pas. */}
        <EmptyState
          icon={FileSearch}
          title="Aucun exercice annuel exploitable"
          description={
            view.provenance?.shown
              ? 'Les états annuels servis pour cet émetteur ne portent aucun exercice dont le résultat net soit publié.'
              : 'Le dépôt XBRL de cet émetteur ne contient aucun rapport annuel dont le résultat net soit publié.'
          }
        />
        <AuditorBlock view={view} />
        <ShelfBlock view={view} />
        <AtmProgramBlock view={view} />
        <CommentLettersBlock symbol={upperSymbol} />
      </div>
    );
  }

  // L'exercice choisi peut sortir de la fenêtre quand `years` diminue : on
  // retombe alors sur le plus récent.
  const activeYear = view.years.some((y) => y.fiscal_year === selected)
    ? selected
    : view.years[0].fiscal_year;
  const detail = yearDetail(view, activeYear);

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <QualityHeader view={view} symbol={upperSymbol} />

      <div className="flex items-center justify-between gap-3 flex-wrap">
        {toolbar}
        <label className="flex items-center gap-2 text-xs text-text-secondary">
          Exercice détaillé
          <select
            value={activeYear}
            onChange={(e) => setSelected(Number(e.target.value))}
            className={SELECT_CLASS}
          >
            {view.years.map((y) => (
              <option key={y.fiscal_year} value={y.fiscal_year}>
                {y.fiscal_year} · clos le {formatDateShort(y.fiscal_period_end)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <HistoryBlock view={view} selectedYear={activeYear} onSelectYear={setSelected} />

      <h2 className="text-xxs uppercase tracking-wider text-text-tertiary pt-2">
        Exercice {detail.fiscalYear} · clos le {formatDateShort(detail.periodEnd)} · montants en{' '}
        {view.currency ?? '—'}
      </h2>

      {/* `view.sourceLine` est lue dans le payload : « SEC EDGAR (XBRL), calcul
          FinTerminal » sur le chemin SEC, la source réelle ailleurs. */}
      <DupontBlock detail={detail} source={view.sourceLine} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <RoicBlock detail={detail} currency={view.currency} source={view.sourceLine} />
        <PiotroskiBlock detail={detail} source={view.sourceLine} />
      </div>
      <AltmanBlock detail={detail} source={view.sourceLine} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <BeneishBlock detail={detail} source={view.sourceLine} />
        <SloanBlock detail={detail} source={view.sourceLine} />
      </div>

      {/* R13-2 : hors des scores — un refus d'étagère n'en retire aucun, et
          les étagères ne dépendent pas de l'exercice détaillé choisi. Même
          règle pour l'auditeur (R12-2), lu dans le dernier rapport annuel, et
          pour le programme de vente au fil du marché (R13-3), juste sous les
          étagères dont il est la suite. Les lettres de commentaires de la SEC
          (R39-2) ont leur propre requête : leur refus ou leur panne n'enlève
          aucun score. */}
      <AuditorBlock view={view} />
      <ShelfBlock view={view} />
      <AtmProgramBlock view={view} />
      <CommentLettersBlock symbol={upperSymbol} />
    </div>
  );
}
