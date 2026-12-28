import { useMemo, useState } from 'react';

import { useMarketColors } from '../markets/colors';
import { useMacroTreasury } from '../../hooks/useMacroLiquidite';
import { treasuryDebtView, treasuryInterestView, treasuryStart } from '../../utils/macroLiquidite';
import IndicatorTile from './IndicatorTile';
import { TREASURY_PERIODS } from './liquiditeSourcesLabels';
import SectionShell, { Card, SectionFooter } from './SectionShell';
import SeriesDetailPanel, { ClickableTile } from './SeriesDetailPanel';

const VIEWS = { debt: treasuryDebtView, interest: treasuryInterestView };

/**
 * Section « Dette et charge d'intérêts (Trésor américain) » —
 * `/macro/us/treasury/{debt|interest}` (back #1449), après les titres de la Fed.
 *
 * DEUX REQUÊTES, UNE PAR JEU, à l'affichage de la section. Chaque jeu garde ses
 * propres états : une table d'intérêts vide n'efface pas la dette.
 *
 * LE TOTAL MENSUEL DES INTÉRÊTS EST CALCULÉ PAR FINTERMINAL — le Trésor publie
 * ~38 lignes par mois et aucun total. La tuile, sa source et la vue détaillée
 * le disent ; les sous-totaux par catégorie aussi.
 */
export default function TreasurySection({ id, title, visible }) {
  const [selected, setSelected] = useState(null); // { dataset, key }
  const [periodKey, setPeriodKey] = useState(null);

  const debtStart = treasuryStart(TREASURY_PERIODS.debt[0]);
  const interestStart = treasuryStart(TREASURY_PERIODS.interest[0]);
  const debtQuery = useMacroTreasury('debt', debtStart, { enabled: visible });
  const interestQuery = useMacroTreasury('interest', interestStart, { enabled: visible });
  const debt = useMemo(() => (debtQuery.data ? treasuryDebtView(debtQuery.data) : null), [debtQuery.data]);
  const interest = useMemo(
    () => (interestQuery.data ? treasuryInterestView(interestQuery.data) : null),
    [interestQuery.data]
  );

  // La vue détaillée relit le jeu sur la période choisie ; à la période par
  // défaut, la clé est celle de la section : aucune requête de plus.
  const periods = selected ? TREASURY_PERIODS[selected.dataset] : [];
  const period = periods.find((p) => p.key === periodKey) ?? periods[0];
  const detailQuery = useMacroTreasury(selected?.dataset ?? 'debt', treasuryStart(period), {
    enabled: visible && !!selected,
  });
  const detailView = useMemo(
    () => (selected && detailQuery.data ? VIEWS[selected.dataset](detailQuery.data) : null),
    [selected, detailQuery.data]
  );
  const detailIndicator = detailView?.indicators?.find((i) => i.key === selected?.key) ?? null;

  const select = (dataset) => (key) => {
    setSelected(key ? { dataset, key } : null);
    setPeriodKey(null);
  };

  // L'enveloppe de la section : chargement tant que les deux chargent, erreur
  // si les deux échouent ; sinon chaque jeu dit son propre état.
  const bothFailed = debtQuery.isError && interestQuery.isError;
  const shellQuery = { isLoading: debtQuery.isLoading && interestQuery.isLoading, isError: bothFailed };
  const shellView = debt || interest || debtQuery.isError || interestQuery.isError ? { state: 'ready' } : null;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Dette fédérale quotidienne et charge d’intérêts mensuelle, telles que publiées — des montants, pas un avis"
      visible={visible}
      query={shellQuery}
      view={shellView}
      skeletonHeight={420}
    >
      <div className="space-y-2.5">
        <DatasetBlock
          title="Dette fédérale (Debt to the Penny)"
          query={debtQuery}
          view={debt}
          selectedKey={selected?.dataset === 'debt' ? selected.key : null}
          onSelect={select('debt')}
          columns="grid-cols-1 sm:grid-cols-3"
        />
        {selected?.dataset === 'debt' && (
          <SeriesDetailPanel
            indicator={detailIndicator}
            periods={periods}
            periodKey={period?.key}
            onPeriod={setPeriodKey}
            loading={detailQuery.isLoading}
            error={detailQuery.isError ? 'La requête n’a pas abouti. Réessayez dans un instant.' : detailView?.unavailableReasonLabel}
            onClose={() => setSelected(null)}
          />
        )}
        <DatasetBlock
          title="Charge d’intérêts de la dette (mensuelle)"
          query={interestQuery}
          view={interest}
          selectedKey={selected?.dataset === 'interest' ? selected.key : null}
          onSelect={select('interest')}
          columns="grid-cols-1 sm:grid-cols-3"
        />
        {selected?.dataset === 'interest' && (
          <SeriesDetailPanel
            indicator={detailIndicator}
            periods={periods}
            periodKey={period?.key}
            onPeriod={setPeriodKey}
            loading={detailQuery.isLoading}
            error={detailQuery.isError ? 'La requête n’a pas abouti. Réessayez dans un instant.' : detailView?.unavailableReasonLabel}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </SectionShell>
  );
}

function DatasetBlock({ title, query, view, selectedKey, onSelect, columns }) {
  const C = useMarketColors();
  let body;
  if (query.isLoading) {
    body = <div className="text-[12px]" style={{ color: C.textTertiary }}>Chargement…</div>;
  } else if (view?.state === 'unavailable') {
    body = (
      <div className="text-[12px]" style={{ color: C.textSecondary }}>
        {view.unavailableReasonLabel}
      </div>
    );
  } else if (query.isError || !view || view.state !== 'ready') {
    body = (
      <div className="text-[12px]" style={{ color: C.textSecondary }}>
        {query.isError
          ? 'La requête n’a pas abouti. Réessayez dans un instant.'
          : 'Réponse illisible : la forme servie n’est pas celle attendue.'}
      </div>
    );
  } else {
    const m = view.meta;
    body = (
      <>
        <div className={`grid ${columns} gap-2.5`}>
          {view.indicators.map((ind) => (
            <ClickableTile key={ind.key} indicator={ind} selected={selectedKey === ind.key} onSelect={onSelect}>
              <IndicatorTile indicator={ind} />
            </ClickableTile>
          ))}
        </div>
        {view.computedByUs !== undefined && (
          <div className="mt-2.5 text-[11px] leading-relaxed" style={{ color: C.textSecondary }} data-testid="interest-computed">
            {view.computedByUs
              ? `Le Trésor publie ${view.publishedSeries} lignes de charge d’intérêts et AUCUN total : les montants ci-dessus sont des sommes calculées par FinTerminal (${view.linesSummed ?? '—'} lignes additionnées pour le dernier mois). `
              : 'Le total servi n’est pas marqué « calculé par FinTerminal » : il est montré tel quel. '}
            {view.method && <span style={{ color: C.textTertiary }}>Méthode servie : {view.method}</span>}
          </div>
        )}
        <SectionFooter
          source={null}
          dateText={m.lastDateText}
          extra={[
            m.stale
              ? `rien de neuf publié depuis ${m.ageDays ?? '—'} jours (au-delà du seuil de ${m.staleAfterDays ?? '—'} jours)`
              : m.ageDays !== null
                ? `dernière valeur il y a ${m.ageDays} jours`
                : null,
            `période servie depuis le ${m.windowStartText}`,
            `historique depuis le ${m.firstDateText}`,
            'cliquer une tuile ouvre son historique',
          ]
            .filter(Boolean)
            .join(' · ')}
        />
      </>
    );
  }
  return (
    <Card padding="12px 16px">
      <div className="mb-2 text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textSecondary }}>
        {title}
      </div>
      {body}
    </Card>
  );
}
