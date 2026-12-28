import { useMemo, useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../../ui';
import { useMarketsSectorPerformance } from '../../../hooks/useMarketsSectorPerformance';
import { sectorPerformanceView } from '../../../utils/marketsSectorPerformance';
import { DIVERGING, divergingFill } from '../colors';
import { HORIZON_LABELS, HORIZONS } from './sectorPerformanceLabels';
import SectorDetail from './SectorDetail';

export function HorizonPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Période">
      {HORIZONS.map((h) => (
        <button
          key={h}
          type="button"
          aria-pressed={value === h}
          onClick={() => onChange(h)}
          className={`shrink-0 px-3 py-1 text-xs rounded-card border ${
            value === h
              ? 'border-text-secondary text-text-primary bg-bg-card'
              : 'border-border text-text-secondary'
          }`}
        >
          {HORIZON_LABELS[h]}
        </button>
      ))}
    </div>
  );
}

function tileTitle(t) {
  const parts = [`${t.gicsSector ?? '—'} (${t.symbol ?? '—'})`];
  if (t.value != null) parts.push(`${t.valueDisplay} depuis la séance du ${t.refDate ?? '—'}`);
  else parts.push(t.rowReasonLabel ?? t.horizonReasonLabel ?? 'valeur non servie');
  if (t.excludedPartial) parts.push(`séance du ${t.excludedPartial} en cours, écartée`);
  if (t.droppedRows) parts.push(`${t.droppedRows} séance(s) sans clôture écartée(s)`);
  return parts.join(' · ');
}

function Tile({ t, open, onOpen }) {
  const bg = t.tone ? divergingFill(t.tone.side, t.tone.intensity) : 'transparent';
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={() => onOpen(t.symbol)}
      className={`rounded-card p-3 flex flex-col gap-1 border min-w-0 text-left ${open ? 'border-text-primary' : 'border-border'}`}
      style={{ backgroundColor: bg }}
      title={tileTitle(t)}
    >
      {/* Tout le texte d'une case est à l'encre principale : le gris
          secondaire ne se lisait plus sur les cases les plus teintées
          (mesuré sur la capture : XLE à −3,27 %, au pôle). */}
      <span className="text-xs font-medium text-text-primary truncate">{t.gicsSector ?? '—'}</span>
      <span className="font-mono text-xxs text-text-primary opacity-80">{t.symbol ?? '—'}</span>
      {t.value != null ? (
        <>
          <span className="font-mono font-tabular text-base font-semibold text-text-primary">{t.valueDisplay}</span>
          <span className="text-xxs text-text-primary opacity-80">depuis le {t.refDate ?? '—'}</span>
        </>
      ) : (
        <span className="text-xs text-text-primary opacity-80">
          <span className="font-mono">—</span> {t.rowReasonLabel ?? t.horizonReasonLabel ?? 'valeur non servie'}
        </span>
      )}
      {t.dDiffers && t.d && <span className="text-xxs text-text-primary opacity-80">dernière séance : {t.d}</span>}
      <span className="text-xxs text-text-primary opacity-80">
        {t.weightDisplay != null
          ? `poids Yahoo ${t.weightDisplay}`
          : 'poids non servi'}
      </span>
    </button>
  );
}

export function Legend({ view }) {
  if (view.scaleDisplay == null) return null;
  const gradient = `linear-gradient(to right, ${DIVERGING.below}, ${DIVERGING.neutral}, ${DIVERGING.above})`;
  return (
    <div className="space-y-1">
      <div className="h-2 rounded-card max-w-xs" style={{ background: gradient }} aria-hidden="true" />
      <div className="flex justify-between max-w-xs font-mono font-tabular text-xxs text-text-secondary">
        <span>-{view.scaleDisplay}</span>
        <span>0</span>
        <span>+{view.scaleDisplay}</span>
      </div>
      <p className="text-xxs text-text-tertiary">
        Teinte : écart à zéro rapporté au plus grand écart de la période parmi les cases servies
        ({view.scaleDisplay}). Bleu au-dessus de zéro, rouge en dessous, gris près de zéro. L’échelle
        change avec la période : deux périodes ne se comparent pas à la teinte, seulement aux chiffres.
      </p>
    </div>
  );
}

/**
 * Marchés › Secteurs — carte des onze secteurs colorée selon la période (F14).
 * Une requête pour les quatre périodes ; ordre servi, jamais retrié.
 */
export default function SectorPerformanceMap() {
  const [horizon, setHorizon] = useState('day');
  // Le secteur ouvert vit dans l'adresse (`?secteur=XLK`) : un lien le rouvre.
  const [params, setParams] = useSearchParams();
  const query = useMarketsSectorPerformance();
  const view = useMemo(
    () => sectorPerformanceView(query.data, { isLoading: query.isLoading, isError: query.isError }, horizon),
    [query.data, query.isLoading, query.isError, horizon]
  );

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-text-primary">Performance des onze secteurs</h2>
        <p className="text-xxs text-text-tertiary mt-0.5">
          Lue sur les fonds sectoriels SPDR (XLB à XLY), un par secteur, cotés aux États-Unis.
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
          title="La performance des secteurs n’a pas pu être chargée"
          description="Les autres blocs de l’onglet Secteurs viennent d’autres requêtes et ne sont pas concernés."
        />
      </section>
    );
  }
  if (view.state === 'none') {
    return (
      <section className="space-y-3">
        {header}
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucune performance servie.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
        </p>
      </section>
    );
  }

  const weightsMissing = view.tiles.every((t) => t.weight == null);
  // Seul un fonds de la carte s'ouvre : une adresse inventée ne part pas au back.
  const asked = params.get('secteur');
  const selected = view.tiles.some((t) => t.symbol === asked) ? asked : null;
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
      {weightsMissing && (
        <p className="text-xxs text-text-secondary">
          Poids des secteurs non servis
          {view.unreachableSectors.length > 0
            ? ` : ${view.unreachableSectors.length} secteur(s) Yahoo sur 11 n’ont pas répondu à la lecture, et le rattachement d’un fonds à son secteur ne se vérifie que sur les onze.`
            : ` : ${view.tiles[0]?.weightReasonLabel ?? 'raison non servie'}.`}
        </p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {view.tiles.map((t) => (
          <Tile key={t.symbol ?? t.gicsSector} t={t} open={selected != null && t.symbol === selected} onOpen={select} />
        ))}
      </div>
      <Legend view={view} />
      <p className="text-xxs text-text-tertiary">Un clic sur une case ouvre le détail du secteur depuis la cotation de son fonds.</p>
      {selected && <SectorDetail key={selected} symbol={selected} onClose={() => select(null)} />}
      <ExpandableNote
        label="Comment lire cette carte"
        items={[
          view.basis
            ? `C’est un ${view.basis} : la clôture de chaque fonds est ajustée de ses versements, pas une simple variation de cours.`
            : 'La base de calcul n’est pas servie : ces chiffres ne se lisent pas comme des rendements.',
          view.dDefinition ? `Dernière séance : ${view.dDefinition}.` : 'Définition de la dernière séance non servie.',
          'Chaque case dit sa séance de référence ; une case sans valeur dit pourquoi, jamais un zéro.',
          view.weightLabel
            ? `Le poids est une ${view.weightLabel}, pas le poids du secteur dans le S&P 500.`
            : 'Le poids n’est pas décrit par la réponse.',
          view.weightDisclaimer ?? 'Source des poids non décrite par la réponse.',
          'Les cases suivent l’ordre servi (alphabétique des fonds), jamais un classement.',
        ]}
        numbered={false}
      />
    </section>
  );
}
