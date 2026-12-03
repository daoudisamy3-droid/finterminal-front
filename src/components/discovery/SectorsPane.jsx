import { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { formatNumber } from '../../utils/format';
import {
  formatSectorCap,
  formatWeight,
  industryView,
  sectorDetailView,
  sectorsView,
} from '../../utils/marketDiscovery';
import { useIndustry, useSector, useSectors } from '../../hooks/useDiscovery';
import SourceBanner from './SourceBanner';
import WeightsSumControl from './WeightsSumControl';
import CompanyRows from './CompanyRows';

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

/** Barre de poids — une longueur, pas une couleur directionnelle. */
function WeightBar({ weight, max }) {
  if (typeof weight !== 'number' || !max) return null;
  const pct = Math.max(1, (weight / max) * 100);
  return (
    <div className="h-1 bg-bg rounded-full overflow-hidden w-full min-w-[60px]">
      <div className="h-full bg-semantic-info" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * Les onze secteurs et leur poids dans le marché actions AMÉRICAIN.
 *
 * `status` avant `value` : la route rend toujours 200, donc une source muette
 * est un état servi (`source: "none"` + `unavailable_reason`) et pas un
 * incident. On teste l'enveloppe AVANT `isError`, comme `SmartMoneyTab` le
 * fait pour `out_of_coverage` — reporter une limite de source comme une panne
 * dirait au lecteur de retenter quelque chose qui ne changera pas.
 */
export default function SectorsPane() {
  const [sectorKey, setSectorKey] = useState(null);
  const [industryKey, setIndustryKey] = useState(null);

  if (industryKey) {
    return (
      <IndustryDetail
        industryKey={industryKey}
        onBack={() => setIndustryKey(null)}
      />
    );
  }
  if (sectorKey) {
    return (
      <SectorDetail
        sectorKey={sectorKey}
        onBack={() => setSectorKey(null)}
        onIndustry={setIndustryKey}
      />
    );
  }
  return <SectorList onSelect={setSectorKey} />;
}

function SectorList({ onSelect }) {
  const { data, isLoading, isError } = useSectors();

  if (isLoading) return <LoadingSkeleton className="h-[520px]" />;

  const view = sectorsView(data);
  if (view.status === 'unavailable') {
    return (
      <DataUnavailable
        reason={
          view.reasonLabel
            ? `Pondérations sectorielles indisponibles : ${view.reasonLabel}`
            : 'Pondérations sectorielles indisponibles'
        }
      />
    );
  }
  if (isError) return <DataUnavailable reason="Les secteurs n’ont pas pu être chargés" />;

  const max = Math.max(...view.sectors.map((s) => s.weight ?? 0), 0);

  return (
    <div className="space-y-4">
      <SourceBanner
        universeLabel={view.universeLabel}
        sourceKindLabel={view.sourceKindLabel}
        disclaimer={view.disclaimer}
        cached={view.cached}
        extra={
          <WeightsSumControl
            weights={view.weights}
            missingSectors={view.missingSectors}
            basis={view.weightBasis}
          />
        }
      />

      <div className="bg-bg-card border border-border rounded-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border">
                <th className={`text-left ${HEAD_CLASS}`}>Secteur</th>
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                  Poids de marché
                </th>
                <th className={`${HEAD_CLASS} w-[22%]`} aria-label="Poids relatif" />
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                  Capitalisation
                </th>
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Sociétés</th>
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Industries</th>
                <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Effectifs</th>
                <th className={HEAD_CLASS} aria-label="Ouvrir" />
              </tr>
            </thead>
            <tbody>
              {view.sectors.map((sector) => (
                <tr
                  key={sector.key}
                  onClick={() => onSelect(sector.key)}
                  className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
                >
                  <td className="py-2 px-3 text-sm text-text-primary">
                    <span className="block">{sector.name}</span>
                    {sector.description && (
                      <span
                        className="block text-xxs text-text-tertiary max-w-[420px] truncate"
                        title={sector.description}
                      >
                        {sector.description}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                    {formatWeight(sector.weight)}
                  </td>
                  <td className="py-2 px-3">
                    <WeightBar weight={sector.weight} max={max} />
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {formatSectorCap(sector.marketCap)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {formatNumber(sector.companies, 0)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {formatNumber(sector.industries, 0)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                    {formatNumber(sector.employees, 0)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <ChevronRight size={13} className="text-text-tertiary" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function BackLink({ onBack, children }) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary transition-colors"
    >
      <ArrowLeft size={12} strokeWidth={1.5} />
      {children}
    </button>
  );
}

function SectorDetail({ sectorKey, onBack, onIndustry }) {
  const { data, isLoading, isError } = useSector(sectorKey);

  if (isLoading) return <LoadingSkeleton className="h-[520px]" />;

  const view = sectorDetailView(data);
  if (view.status === 'unavailable') {
    return (
      <div className="space-y-3">
        <BackLink onBack={onBack}>Tous les secteurs</BackLink>
        <DataUnavailable
          reason={
            view.reasonLabel
              ? `Secteur indisponible : ${view.reasonLabel}`
              : 'Secteur indisponible'
          }
        />
      </div>
    );
  }
  if (isError) return <DataUnavailable reason="Le secteur n’a pas pu être chargé" />;

  return (
    <div className="space-y-4">
      <BackLink onBack={onBack}>Tous les secteurs</BackLink>

      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <h2 className="text-sm font-semibold text-text-primary">{view.name}</h2>
          <p className="text-xs text-text-secondary font-mono font-tabular">
            {formatWeight(view.overview?.market_weight)} du marché actions US ·{' '}
            {formatSectorCap(view.overview?.market_cap_usd)} ·{' '}
            {formatNumber(view.overview?.companies_count, 0)} sociétés
          </p>
        </div>
        {view.overview?.description && (
          <p className="text-xs text-text-tertiary leading-relaxed mt-2">
            {view.overview.description}
          </p>
        )}
      </div>

      <SourceBanner
        universeLabel={view.universeLabel}
        sourceKindLabel={view.sourceKindLabel}
        disclaimer={view.disclaimer}
      />

      {/* LES INDUSTRIES — poids DU SECTEUR, jamais du marché. Le dénominateur
          est nommé : deux pourcentages qui portent le même nom et pas le même
          dénominateur ne se comparent pas, et se multiplier entre eux encore
          moins. */}
      <section className="bg-bg-card border border-border rounded-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h3 className="text-sm font-semibold text-text-primary">
            Industries ({formatNumber(view.industries.n, 0)})
          </h3>
          <div className="mt-1">
            <WeightsSumControl weights={view.industries.weights} basis={view.industries.basis} />
          </div>
        </div>
        <div className="divide-y divide-border">
          {view.industries.rows.map((industry) => (
            <button
              key={industry.key}
              type="button"
              onClick={() => onIndustry(industry.key)}
              className="w-full px-4 py-2 flex items-center justify-between gap-3 hover:bg-bg-hover transition-colors text-left"
            >
              <span className="text-sm text-text-primary truncate">{industry.name}</span>
              <span className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-[13px] font-tabular text-text-secondary">
                  {formatWeight(industry.weight_in_sector)}
                </span>
                <ChevronRight size={13} className="text-text-tertiary" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* LES SOCIÉTÉS PHARES — deux poids par ligne, et le second est CALCULÉ.
          `weight_in_market` est le produit du poids dans le secteur par le
          poids du secteur : exact par construction, mais non publié par la
          source, donc nommé comme calculé. */}
      <section className="bg-bg-card border border-border rounded-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h3 className="text-sm font-semibold text-text-primary">
            Sociétés phares ({formatNumber(view.companies.n, 0)})
          </h3>
          <div className="mt-1 space-y-1">
            <WeightsSumControl
              weights={view.companies.weights}
              basis={view.companies.basis}
              label="Cette liste"
            />
            {view.companies.marketBasis && (
              <p className="text-xxs text-text-tertiary">
                Poids de marché : {view.companies.marketBasis}
              </p>
            )}
          </div>
        </div>
        <CompanyRows rows={view.companies.rows} />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <FundList title="ETF représentatifs" rows={view.etfs} />
        <FundList title="Fonds représentatifs" rows={view.funds} />
      </div>
    </div>
  );
}

function FundList({ title, rows }) {
  if (!rows || rows.length === 0) return null;
  return (
    <section className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      </div>
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row.symbol} className="px-4 py-2 flex items-center gap-3">
            <span className="font-mono text-[13px] font-tabular text-text-primary w-16 shrink-0">
              {row.symbol}
            </span>
            <span className="text-sm text-text-secondary truncate" title={row.name}>
              {row.name}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function IndustryDetail({ industryKey, onBack }) {
  const { data, isLoading, isError } = useIndustry(industryKey);

  if (isLoading) return <LoadingSkeleton className="h-[480px]" />;

  const view = industryView(data);
  if (view.status === 'unavailable') {
    return (
      <div className="space-y-3">
        <BackLink onBack={onBack}>Retour au secteur</BackLink>
        <DataUnavailable
          reason={
            view.reasonLabel
              ? `Industrie indisponible : ${view.reasonLabel}`
              : 'Industrie indisponible'
          }
        />
      </div>
    );
  }
  if (isError) return <DataUnavailable reason="L’industrie n’a pas pu être chargée" />;

  return (
    <div className="space-y-4">
      <BackLink onBack={onBack}>Retour au secteur</BackLink>

      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <h2 className="text-sm font-semibold text-text-primary">
            {view.name}
            {view.sectorName && (
              <span className="text-text-tertiary font-normal"> · {view.sectorName}</span>
            )}
          </h2>
          <p className="text-xs text-text-secondary font-mono font-tabular">
            {formatWeight(view.overview?.market_weight)} de son secteur ·{' '}
            {formatSectorCap(view.overview?.market_cap_usd)} ·{' '}
            {formatNumber(view.overview?.companies_count, 0)} sociétés
          </p>
        </div>
        {view.overview?.description && (
          <p className="text-xs text-text-tertiary leading-relaxed mt-2">
            {view.overview.description}
          </p>
        )}
      </div>

      <SourceBanner
        universeLabel={view.universeLabel}
        sourceKindLabel={view.sourceKindLabel}
        disclaimer={view.disclaimer}
      />

      <section className="bg-bg-card border border-border rounded-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <h3 className="text-sm font-semibold text-text-primary">
            Sociétés phares ({formatNumber(view.companies.n, 0)})
          </h3>
          <div className="mt-1">
            <WeightsSumControl
              weights={view.companies.weights}
              basis={view.companies.basis}
              label="Cette liste"
            />
          </div>
        </div>
        <CompanyRows rows={view.companies.rows} />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CompanyRows.Performance
          title="Rendement depuis le début d’année"
          rows={view.topPerforming}
        />
        <CompanyRows.Growth title="Croissance attendue" rows={view.topGrowth} />
      </div>
    </div>
  );
}
