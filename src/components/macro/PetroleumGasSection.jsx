import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useMarketColors } from '../markets/colors';
import { useStatePetroleumGas } from '../../hooks/useWorldBank';
import { parseCodes } from '../../utils/worldBank';
import { petroleumGasView } from '../../utils/petroleumGas';
import { WB_DEFAULT_COUNTRY } from './worldBankLabels';
import SectionShell, { Card } from './SectionShell';

/**
 * Macro › Pays, réserves de pétrole et de gaz (F200, back R149-5d).
 *
 * Même pays que la fiche (`?pays=`), une requête. Le chiffre est une photo de
 * 2021 d'une source fermée : l'année et la fermeture sont écrites À CÔTÉ du
 * chiffre, pas en note. Aucun verdict, aucune somme entre pays.
 */
export default function PetroleumGasSection({ id = 'pays-petrole-gaz' }) {
  const C = useMarketColors();
  const [search] = useSearchParams();
  const code = parseCodes(search.get('pays'))[0] ?? WB_DEFAULT_COUNTRY;
  const query = useStatePetroleumGas(code);
  const view = useMemo(() => (query.data ? petroleumGasView(query.data) : null), [query.data]);

  return (
    <SectionShell
      id={id}
      title="Réserves de pétrole et de gaz (CIA, 2021)"
      hint="Photo de 2021, source fermée depuis février 2026 : ces chiffres ne seront plus mis à jour"
      visible
      query={query}
      view={view}
      skeletonHeight={140}
      emptyReason="Réponse vide ou illisible : aucune réserve à montrer."
    >
      {view?.state === 'ready' && (
        <Card padding="14px 16px">
          <div data-testid="petrole-gaz">
            <div className="text-[12px]" style={{ color: C.textSecondary }}>
              <span style={{ color: C.textPrimary, fontWeight: 600 }}>{view.name}</span>
              {view.code && (
                <>
                  {' · '}
                  <span className="font-mono">{view.code}</span>
                </>
              )}
            </div>
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Reserve label="Pétrole brut, réserves estimées" field={view.oil} closedSince={view.closedSince} />
              <Reserve label="Gaz naturel, réserves prouvées" field={view.gas} closedSince={view.closedSince} />
            </div>
            {view.rule && (
              <p className="mt-3 text-[11px] leading-relaxed" style={{ color: C.textSecondary }}>
                {view.rule}
              </p>
            )}
            <div className="mt-3 text-[10px] leading-relaxed" style={{ color: C.textTertiary }}>
              {view.attribution}
              {view.licence && (
                <>
                  {' · '}
                  {view.licenceUrl ? (
                    <a href={view.licenceUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>
                      {view.licence}
                    </a>
                  ) : (
                    view.licence
                  )}
                </>
              )}
              {view.readOn && ` · copie lue le ${view.readOn.split('-').reverse().join('/')}`}
            </div>
          </div>
        </Card>
      )}
    </SectionShell>
  );
}

function Reserve({ label, field, closedSince }) {
  const C = useMarketColors();
  return (
    <div style={{ border: `0.5px solid ${C.cardBorder}`, borderRadius: '10px', padding: '10px 12px' }}>
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textTertiary }}>
        {label}
      </div>
      <div className="mt-1 text-[18px] font-mono font-tabular" style={{ color: C.textPrimary }}>
        {field.text}
      </div>
      {field.reason ? (
        <div className="mt-1 text-[11px]" style={{ color: C.textSecondary }}>
          {field.reason} — ce n’est pas une réserve nulle
        </div>
      ) : (
        <>
          <div className="mt-1 text-[11px]" style={{ color: C.amber }}>
            Estimation {field.year ?? 'd’année inconnue'} · source fermée depuis {closedSince ?? '—'}
          </div>
          {field.sourceText && (
            <div className="mt-0.5 text-[10px]" style={{ color: C.textTertiary }}>
              Texte de la fiche : « {field.sourceText} »
            </div>
          )}
        </>
      )}
    </div>
  );
}
