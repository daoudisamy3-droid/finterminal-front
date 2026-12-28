import { useMemo, useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../../ui';
import { useMarketsSectorPerformance } from '../../../hooks/useMarketsSectorPerformance';
import { marketSectorView } from '../../../utils/marketSectors';
import { divergingFill } from '../colors';
import { HorizonPicker, Legend } from './SectorPerformanceMap';
import SectorDetail from './SectorDetail';

function tileTitle(t, horizonLabel) {
  const e = t.etf;
  const parts = [`${t.gicsSector ?? '—'} · ETF ${e?.symbol ?? t.symbol ?? '—'}`];
  if (t.icbCode) parts.push(`code ICB ${t.icbCode}`);
  if (t.rowClassificationNote) parts.push(t.rowClassificationNote);
  if (e?.name) parts.push(e.name);
  if (e?.indexTracked) parts.push(`suit ${e.indexTracked}`);
  if (t.value != null) parts.push(`${horizonLabel} : ${t.valueDisplay} depuis la séance du ${t.refDate ?? '—'}`);
  else parts.push(t.rowReasonLabel ?? t.horizonReasonLabel ?? 'valeur non servie');
  if (e?.distributionLabel) parts.push(e.distributionLabel);
  if (e?.inceptionDate) parts.push(`lancé le ${e.inceptionDate}`);
  if (e?.historyStart) parts.push(`historique servi depuis le ${e.historyStart}`);
  if (e?.venueMic) parts.push(`coté sur ${e.venueMic}`);
  if (t.excludedPartial) parts.push(`séance du ${t.excludedPartial} en cours, écartée`);
  if (t.droppedRows) parts.push(`${t.droppedRows} séance(s) sans clôture écartée(s)`);
  return parts.join(' · ');
}

// Une case : performance, période, séance, méthode (ETF + symbole), classification, devise.
function EtfTile({ t, horizonLabel, classification, sessionDate, open, onOpen }) {
  const bg = t.tone ? divergingFill(t.tone.side, t.tone.intensity) : 'transparent';
  const session = t.d ?? sessionDate;
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={() => onOpen(t.symbol)}
      className={`rounded-card p-3 flex flex-col gap-1 border min-w-0 text-left ${open ? 'border-text-primary' : 'border-border'}`}
      style={{ backgroundColor: bg }}
      title={tileTitle(t, horizonLabel)}
    >
      <span className="text-xs font-medium text-text-primary truncate">{t.gicsSector ?? '—'}</span>
      <span className="text-xxs text-text-primary opacity-80">
        ETF <span className="font-mono">{t.etf?.symbol ?? t.symbol ?? '—'}</span>
      </span>
      {t.value != null ? (
        <>
          <span className="font-mono font-tabular text-base font-semibold text-text-primary">{t.valueDisplay}</span>
          <span className="text-xxs text-text-primary opacity-80">
            {horizonLabel}, depuis le {t.refDate ?? '—'}
          </span>
        </>
      ) : (
        <span className="text-xs text-text-primary opacity-80">
          <span className="font-mono">—</span> {t.rowReasonLabel ?? t.horizonReasonLabel ?? 'valeur non servie'}
        </span>
      )}
      <span className="text-xxs text-text-primary opacity-80">séance du {session ?? '—'}</span>
      <span className="text-xxs text-text-primary opacity-80">
        {classification ?? 'classification non servie'} · {t.etf?.currency ?? 'devise non servie'}
      </span>

    </button>
  );
}

/**
 * Marchés › Secteurs hors États-Unis (P30 étape 1) : la carte des secteurs lue
 * sur un fonds indiciel (ETF) par secteur. Même grammaire que la carte US
 * (une teinte, ordre servi, chaque case dit sa séance), plus le fonds lu, la
 * classification et la devise ; un secteur absent est écrit avec sa raison.
 */
export default function EtfSectorMap({ market, marketLabel }) {
  const [horizon, setHorizon] = useState('day');
  const [params, setParams] = useSearchParams();
  const query = useMarketsSectorPerformance({ market });
  const view = useMemo(
    () => marketSectorView(query.data, { isLoading: query.isLoading, isError: query.isError }, horizon),
    [query.data, query.isLoading, query.isError, horizon]
  );
  const title = view.marketLabel ?? marketLabel;

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-text-primary">Performance des secteurs · {title}</h2>
        <p className="text-xxs text-text-tertiary mt-0.5">
          Lue sur un fonds indiciel (ETF) par secteur
          {view.state === 'ready' && view.calendarMic && <>, séances de la place {view.calendarMic}</>}
          {view.state === 'ready' && view.source && <> · source {view.source}</>}.
        </p>
      </div>
      <HorizonPicker value={horizon} onChange={setHorizon} />
    </div>
  );

  if (view.state === 'pending') {
    return (
      <section className="space-y-3">
        {header}
        <LoadingSkeleton className="h-48" />
      </section>
    );
  }
  if (view.state === 'failed') {
    return (
      <section className="space-y-3">
        {header}
        <EmptyState
          icon={LayoutGrid}
          title={`La performance des secteurs (${title}) n’a pas pu être chargée`}
          description="Le choix d’un autre marché reste possible ; les États-Unis viennent d’une autre requête."
        />
      </section>
    );
  }
  if (view.state === 'none') {
    return (
      <section className="space-y-3">
        {header}
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucune performance servie pour ce marché.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
        </p>
      </section>
    );
  }

  // Seul un fonds de la carte de CE marché s'ouvre : une adresse inventée ne part pas au back.
  const asked = params.get('secteur');
  const selectedTile = view.tiles.find((t) => t.symbol != null && t.symbol === asked) ?? null;
  const selected = selectedTile?.symbol ?? null;
  const select = (symbol) => {
    const next = new URLSearchParams(params);
    if (symbol && symbol !== selected) next.set('secteur', symbol);
    else next.delete('secteur');
    setParams(next, { replace: true });
  };
  return (
    <section className="space-y-3">
      {header}
      <p className="text-xs text-text-secondary">
        {view.horizonLabel} :{' '}
        {view.asOf
          ? <>dernière séance complète du <span className="font-mono font-tabular text-text-primary">{view.asOf}</span></>
          : <>dernière séance commune non servie ({view.asOfReasonLabel ?? '—'})</>}
        {view.horizonDefinition && <> · référence : {view.horizonDefinition} (D : la dernière séance complète)</>}
        {' · '}
        {view.basis ?? <>base non servie ({view.basisReason ?? '—'})</>}
        {view.served != null && view.of != null && view.served < view.of && (
          <> · {view.served} fonds servis sur {view.of}</>
        )}
      </p>
      <p className="text-xxs text-text-secondary">
        {view.classificationNote
          ?? (view.classification ? `Classification ${view.classification}.` : 'Classification des secteurs non servie.')}
        {view.currencyNote && <> · {view.currencyNote}</>}
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {view.tiles.map((t) => (
          <EtfTile
            key={t.symbol ?? t.gicsSector}
            t={t}
            horizonLabel={view.horizonLabel}
            classification={view.classification}
            sessionDate={view.asOf}
            open={selected != null && t.symbol === selected}
            onOpen={select}
          />
        ))}
      </div>
      {view.tiles.some((t) => t.rowClassificationNote) && (
        <ul className="space-y-0.5" aria-label="Fonds hors de la classification">
          {view.tiles.filter((t) => t.rowClassificationNote).map((t) => (
            <li key={t.symbol} className="text-xxs text-text-secondary">
              <span className="text-text-primary">{t.gicsSector ?? '—'}</span> (<span className="font-mono">{t.etf?.symbol ?? t.symbol}</span>) : {t.rowClassificationNote}.
            </li>
          ))}
        </ul>
      )}
      {view.absent.length > 0 && (
        <div className="space-y-1" aria-label="Secteurs absents">
          <p className="text-xs text-text-secondary">
            {view.absent.length === 1 ? 'Un secteur absent :' : `${view.absent.length} secteurs absents :`}
          </p>
          <ul className="space-y-0.5">
            {view.absent.map((a) => (
              <li key={a.key ?? a.label} className="text-xxs text-text-secondary">
                <span className="text-text-primary">{a.label}</span> — {a.reason ?? 'raison non servie'}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Legend view={view} />
      <p className="text-xxs text-text-tertiary">Un clic sur une case ouvre le détail du secteur depuis la cotation de son fonds.</p>
      {selected && (
        <SectorDetail
          key={`${market}-${selected}`}
          symbol={selected}
          market={market}
          etf={selectedTile.etf}
          sectorLabel={selectedTile.gicsSector}
          classification={view.classification}
          onClose={() => select(null)}
        />
      )}
      <ExpandableNote
        label="Comment lire cette carte"
        items={[
          view.basis
            ? `C’est un ${view.basis} : la clôture de chaque fonds est ajustée de ses versements, pas une simple variation de cours.`
            : 'La base de calcul n’est pas servie : ces chiffres ne se lisent pas comme des rendements.',
          view.dDefinition ? `Dernière séance : ${view.dDefinition}.` : 'Définition de la dernière séance non servie.',
          'Chaque secteur est lu sur UN fonds indiciel, dans la devise de ce fonds : c’est la performance du fonds, frais compris, pas celle de l’indice.',
          'Chaque case dit sa séance de référence ; une case sans valeur dit pourquoi, jamais un zéro. Un secteur sans fonds fiable est écrit absent avec sa raison, jamais remplacé.',
          'Les cases suivent l’ordre servi, jamais un classement.',
        ]}
        numbered={false}
      />
    </section>
  );
}
