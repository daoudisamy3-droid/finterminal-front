import { useMemo, useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../../ui';
import { useMarketsSectorPerformance } from '../../../hooks/useMarketsSectorPerformance';
import { countrySectorView, fxSentence, topOverHalfSentence } from '../../../utils/countrySectors';
import { formatNumber } from '../../../utils/format';
import { divergingFill } from '../colors';
import { HorizonPicker, Legend } from './SectorPerformanceMap';
import { COUNTRY_METHOD_LABEL } from './sectorMarketLabels';
import CountrySectorDetail from './CountrySectorDetail';

// Hors zone euro : la valeur en euros sous la valeur locale, avec ses deux taux, ou sa raison.
function EurLine({ eur }) {
  if (!eur) return null;
  return eur.value != null ? (
    <span className="text-xxs text-text-primary opacity-80">
      en euros : <span className="font-mono font-tabular">{eur.display}</span>
      {eur.fx && <> ({fxSentence(eur.fx)})</>}
    </span>
  ) : (
    <span className="text-xxs text-text-primary opacity-80">
      en euros : <span className="font-mono">—</span> {eur.reasonLabel}
    </span>
  );
}

// Une case : performance, période, séance, sociétés, première société, méthode, classification, devise.
function CountryTile({ t, horizonLabel, classification, sessionDate, open, onOpen, dual, eurServed }) {
  const bg = t.tone ? divergingFill(t.tone.side, t.tone.intensity) : 'transparent';
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-label={`Secteur ${t.label}`}
      onClick={() => onOpen(t.sectorKey)}
      className={`rounded-card p-3 flex flex-col gap-1 border min-w-0 text-left ${open ? 'border-text-primary' : 'border-border'}`}
      style={{ backgroundColor: bg }}
    >
      <span className="text-xs font-medium text-text-primary truncate">{t.label}</span>
      {t.value != null ? (
        <>
          <span className="font-mono font-tabular text-base font-semibold text-text-primary">
            {t.valueDisplay}
            {dual && t.currency && <span className="text-xxs font-normal font-sans"> en {t.currency}</span>}
          </span>
          <EurLine eur={t.eur} />
          <span className="text-xxs text-text-primary opacity-80">{horizonLabel}, depuis le {t.refDate ?? '—'}</span>
        </>
      ) : (
        <span className="text-xs text-text-primary opacity-80">
          <span className="font-mono">—</span> {t.reasonLabel}
        </span>
      )}
      <span className="text-xxs text-text-primary opacity-80">séance du {sessionDate ?? '—'}</span>
      <span className="text-xxs text-text-primary opacity-80">
        {t.companiesCountDisplay} sociétés
        {t.topCompany && (
          <> · 1<sup>re</sup> : {t.topCompany.name} <span className="font-mono font-tabular">{t.topCompany.weightDisplay}</span></>
        )}
      </span>
      <span className="text-xxs text-text-primary opacity-80">
        {COUNTRY_METHOD_LABEL} · {classification ?? 'classification non servie'} · {t.currency ?? 'devise non servie'}
        {/* Tadawul : aucun taux BCE du riyal, la case ne se dit pas « et EUR ». */}
        {eurServed && ' et EUR'}
      </span>
    </button>
  );
}

/**
 * Marchés › Secteurs d'un pays (P30 étape 2, France d'abord) : la carte des
 * secteurs CALCULÉE par le serveur sur les sociétés cotées (aucun ETF). Même
 * grammaire que les autres cartes (une teinte, ordre servi, chaque case dit
 * sa séance) ; moins de cinq sociétés → « échantillon trop petit », jamais de
 * chiffre ; la règle de rattachement servie est dans une note dépliable.
 */
export default function CountrySectorMap({ market, marketLabel }) {
  const [horizon, setHorizon] = useState('day');
  const [params, setParams] = useSearchParams();
  const query = useMarketsSectorPerformance({ market });
  const view = useMemo(
    () => countrySectorView(query.data, { isLoading: query.isLoading, isError: query.isError }, horizon),
    [query.data, query.isLoading, query.isError, horizon]
  );
  const title = view.marketLabel ?? marketLabel;

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-text-primary">Performance des secteurs · {title}</h2>
        <p className="text-xxs text-text-tertiary mt-0.5">
          Calculée sur les sociétés cotées, pondérée par la capitalisation de début de période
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
          description="Le choix d’un autre marché reste possible ; chaque marché vient de sa propre requête."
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

  // Seule une clé de la carte de CE marché s'ouvre : une adresse inventée ne part pas au back.
  const asked = params.get('secteur');
  const selectedTile = view.tiles.find((t) => t.sectorKey != null && t.sectorKey === asked) ?? null;
  const selected = selectedTile?.sectorKey ?? null;
  const select = (key) => {
    const next = new URLSearchParams(params);
    if (key && key !== selected) next.set('secteur', key);
    else next.delete('secteur');
    setParams(next, { replace: true });
  };
  const heavy = view.tiles.filter((t) => t.topOverHalf && t.topCompany);
  const a = view.attachment;

  return (
    <section className="space-y-3">
      {header}
      {!view.anyValue && view.captureStartedDisplay && (
        <p className="text-xs text-text-secondary" role="status">
          Aucune performance encore : la capture a commencé le{' '}
          <span className="font-mono font-tabular text-text-primary">{view.captureStartedDisplay}</span> ; la performance
          apparaît dès la deuxième séance capturée
          {view.capturesCount != null && <> ({formatNumber(view.capturesCount, 0)} capture{view.capturesCount > 1 ? 's' : ''} à ce jour)</>}.
        </p>
      )}
      <p className="text-xs text-text-secondary">
        {view.horizonLabel} : dernière séance capturée du{' '}
        <span className="font-mono font-tabular text-text-primary">{view.asOf ?? '—'}</span>
        {view.horizonDefinition && <> · référence : {view.horizonDefinition} (D : la dernière séance capturée)</>}
        {' · '}
        {view.basis ?? 'base de calcul non servie'}
      </p>
      {view.survivorshipNote && <p className="text-xs text-text-secondary">{view.survivorshipNote}</p>}
      <p className="text-xxs text-text-secondary">
        {view.classification ? `Classification ${view.classification}` : 'Classification non servie'}
        {view.classificationNote && <> : {view.classificationNote}</>}
        {view.currencyNote && <> · {view.currencyNote}</>}
      </p>
      {view.fxConvention?.unavailableReason ? (
        <p className="text-xxs text-text-secondary">
          Performance servie en {view.fxConvention.currency ?? 'devise locale'} seulement, aucune valeur en euros :{' '}
          {view.fxConvention.unavailableLabel}.
        </p>
      ) : view.fxConvention && (
        <p className="text-xxs text-text-secondary">
          Performance servie en {view.fxConvention.currency ?? 'devise locale'} et en euros, convertie par le{' '}
          {view.fxConvention.source ?? 'taux servi'}
          {view.fxConvention.series && <> (série <span className="font-mono">{view.fxConvention.series}</span>)</>} :
          chaque case dit ses deux taux et leur date.
        </p>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {view.tiles.map((t) => (
          <CountryTile
            key={t.sectorKey ?? t.label}
            t={t}
            horizonLabel={view.horizonLabel}
            classification={view.classification}
            sessionDate={view.asOf}
            open={selected != null && t.sectorKey === selected}
            onOpen={select}
            dual={view.fxConvention != null}
            eurServed={view.fxConvention != null && !view.fxConvention.unavailableReason}
          />
        ))}
      </div>
      {heavy.length > 0 && (
        <ul className="space-y-0.5" aria-label="Secteurs dominés par une société">
          {heavy.map((t) => (
            <li key={t.sectorKey} className="text-xxs text-text-secondary">
              <span className="text-text-primary">{t.label}</span> — {topOverHalfSentence(t, 'du secteur')}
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
            {view.absent.map((x) => (
              <li key={x.key ?? x.label} className="text-xxs text-text-secondary">
                <span className="text-text-primary">{x.label}</span> — {x.reason ?? 'raison non servie'}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Legend view={view} />
      <p className="text-xxs text-text-tertiary">Un clic sur une case ouvre ses industries, puis la liste de ses sociétés.</p>
      {selected && (
        <CountrySectorDetail
          key={`${market}-${selected}`}
          sectorKey={selected}
          market={market}
          horizon={horizon}
          onClose={() => select(null)}
        />
      )}
      {a && (
        <ExpandableNote
          label="Quelles sociétés comptent pour ce pays"
          intro={a.rule ? `Règle servie : ${a.rule}.` : 'Règle de rattachement non servie.'}
          items={[
            ...a.attached.map((x) => `Comptées pour le pays hors de la règle du domicile — ${x.label} : ${x.count != null ? formatNumber(x.count, 0) : '—'}.`),
            a.attached.some((x) => x.count > 0)
              ? 'La liste des sociétés de chaque secteur marque ces sociétés rattachées, avec leur domicile servi.'
              : null,
            ...a.exceptions.map((e) => `Exception nommée (ISIN ${e.isin ?? '—'}) : ${e.reason ?? 'raison non servie'}.`),
            ...a.refusals.map((e) => `Non rattachée (ISIN ${e.isin ?? '—'}) : ${e.reason ?? 'raison non servie'}.`),
            `Séance du ${a.asOf ?? '—'} : ${a.listed != null ? formatNumber(a.listed, 0) : '—'} lignes cotées lues, ${a.retained != null ? formatNumber(a.retained, 0) : '—'} sociétés retenues.`,
            ...a.excluded.map((x) => `Exclues et comptées — ${x.label} : ${x.count != null ? formatNumber(x.count, 0) : '—'}.`),
            a.withoutPrice != null ? `Retenues sans cours : ${formatNumber(a.withoutPrice, 0)}.` : null,
            a.withoutMarketCap != null ? `Retenues sans capitalisation : ${formatNumber(a.withoutMarketCap, 0)} (sans poids, écartées du calcul).` : null,
          ]}
          numbered={false}
        />
      )}
      <ExpandableNote
        label="Comment lire cette carte"
        items={[
          view.basis
            ? `C’est une ${view.basis} : un rendement de COURS, les dividendes n’y sont pas.`
            : 'La base de calcul n’est pas servie : ces chiffres ne se lisent pas comme des rendements.',
          view.weighting ? `Pondération : ${view.weighting}.` : null,
          view.composition ? `Composition : ${view.composition}.` : null,
          'Une société qui fait une division d’actions dans la période est écartée du calcul et comptée (motif « division d’actions dans la période »).',
          view.minCompanies != null
            ? `Moins de ${formatNumber(view.minCompanies, 0)} sociétés : « échantillon trop petit », aucune performance montrée.`
            : null,
          'Quand la première société pèse plus de la moitié du secteur, la carte le dit : la performance du secteur est alors surtout la sienne.',
          view.dDefinition ? `Dernière séance : ${view.dDefinition}.` : null,
          view.fxConvention?.convention ? `En euros : ${view.fxConvention.convention}.` : null,
          view.priceUnitNote ? `Unités : ${view.priceUnitNote}.` : null,
          'Aucun historique n’est reconstruit avant la première capture : une performance n’existe qu’entre deux captures réelles.',
          view.sourceNote ? `Source : ${view.sourceNote}.` : null,
          'Les cases suivent l’ordre servi, jamais un classement.',
        ]}
        numbered={false}
      />
    </section>
  );
}
