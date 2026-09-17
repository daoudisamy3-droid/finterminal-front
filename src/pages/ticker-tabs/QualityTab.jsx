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
import { yearDetail } from '../../utils/quality';
import { formatDateShort } from '../../utils/date';

const SELECT_CLASS =
  'h-8 px-2 rounded-btn bg-bg border border-border text-xs text-text-primary focus:outline-none focus:border-border-hover';

const YEAR_LABELS = QUALITY_YEAR_OPTIONS.map((o) => o.label);

/**
 * Onglet Qualité — `/quality` (back PR #103).
 *
 * Placé juste après « Fondamentaux » : les scores sont calculés depuis les
 * mêmes séries XBRL que `fundamentals/long`, avec la même gate US.
 *
 * Cinq états : chargement → `unavailable` (404 `out_of_coverage`, émetteur
 * non US : ce n'est pas une panne) → erreur → `empty` (200 sans exercice) →
 * contenu. Le sélecteur `years` garde l'écran précédent pendant la bascule.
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

  if (view?.state === 'unavailable') {
    return (
      <div className="p-4 sm:p-6">
        <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-text-primary">Qualité fondamentale</h3>
          <DataUnavailable reason={view.reason} />
          {view.detail && (
            <p className="text-xxs text-text-tertiary">Réponse du serveur : « {view.detail} »</p>
          )}
        </div>
      </div>
    );
  }

  if (isError || !view) {
    return (
      <div className="p-4 sm:p-6">
        <DataUnavailable reason="Les scores de qualité n’ont pas pu être chargés (SEC ou serveur injoignable). Réessaie plus tard." />
      </div>
    );
  }

  const toolbar = (
    <div className={`flex items-center gap-3 flex-wrap ${isPlaceholderData ? 'opacity-60' : ''}`}>
      <span className="text-xs text-text-secondary">Exercices servis</span>
      <TimeframeToggle options={YEAR_LABELS} value={yearsLabel} onChange={setYearsLabel} />
    </div>
  );

  if (view.state === 'empty') {
    return (
      <div className="p-4 sm:p-6 space-y-4">
        <QualityHeader view={view} symbol={upperSymbol} />
        {toolbar}
        <EmptyState
          icon={FileSearch}
          title="Aucun exercice annuel exploitable"
          description="Le dépôt XBRL de cet émetteur ne contient aucun rapport annuel dont le résultat net soit publié."
        />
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

      <DupontBlock detail={detail} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <RoicBlock detail={detail} currency={view.currency} />
        <PiotroskiBlock detail={detail} />
      </div>
      <AltmanBlock detail={detail} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <BeneishBlock detail={detail} />
        <SloanBlock detail={detail} />
      </div>
    </div>
  );
}
