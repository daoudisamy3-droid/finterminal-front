import { useMemo, useState } from 'react';

import { useMarketColors } from '../markets/colors';
import { useShortPositionsEurope } from '../../hooks/useShortPositionsEurope';
import { shortPositionsParams, shortPositionsView } from '../../utils/shortPositionsEurope';
import { SP_CAVEATS, SP_EMPTY_SEARCH, SP_SEARCH_HINT } from './shortPositionsEuropeLabels';
import SectionShell, { Card, SectionFooter } from './SectionShell';

/**
 * Section « Positions vendeuses — Royaume-Uni et Danemark »
 * (`/short-positions/aggregated`, back `#1010`), après les primary dealers.
 *
 * Aucune jointure avec le portefeuille : la clé des registres est l'ISIN de
 * l'action locale, et une ligne détenue à New York en porte un autre. Deviner
 * la correspondance attribuerait une position au mauvais émetteur ; la
 * recherche par nom laisse ce choix au lecteur.
 */
export default function ShortPositionsEuropeSection({ id, title, visible }) {
  const [typed, setTyped] = useState('');
  const [submitted, setSubmitted] = useState('');
  const params = useMemo(() => shortPositionsParams(submitted), [submitted]);
  const query = useShortPositionsEurope(params, { enabled: visible });
  const view = useMemo(() => (query.data ? shortPositionsView(query.data) : null), [query.data]);
  const searching = params.q !== undefined || params.isin !== undefined;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Part du capital que des vendeurs à découvert ont déclarée aux autorités — une mesure, pas un avis"
      visible={visible}
      query={query}
      view={view?.state === 'malformed' ? { state: 'empty' } : view}
      skeletonHeight={420}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
      toolbar={
        <SearchBar
          typed={typed}
          onType={setTyped}
          onSubmit={() => setSubmitted(typed)}
          onClear={() => {
            setTyped('');
            setSubmitted('');
          }}
          searching={searching}
        />
      }
    >
      {view?.state === 'ready' && <Positions view={view} searching={searching} />}
    </SectionShell>
  );
}

function SearchBar({ typed, onType, onSubmit, onClear, searching }) {
  const C = useMarketColors();
  const button = 'px-3 py-1.5 rounded-lg text-[12px]';
  const style = { border: `0.5px solid ${C.cardBorder}`, color: C.textPrimary, backgroundColor: C.cardBg };
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <input
        value={typed}
        onChange={(e) => onType(e.target.value)}
        aria-label="Société ou code ISIN"
        placeholder="Société ou code ISIN"
        maxLength={80}
        className={`${button} w-56`}
        style={style}
      />
      <button type="submit" className={button} style={style}>
        Chercher
      </button>
      {searching && (
        <button type="button" className={button} style={style} onClick={onClear}>
          Voir les plus importantes
        </button>
      )}
      <span className="text-[11px] basis-full" style={{ color: C.textTertiary }}>
        {SP_SEARCH_HINT}
      </span>
    </form>
  );
}

function Positions({ view, searching }) {
  const C = useMarketColors();
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textSecondary }}>
        {searching
          ? `Résultat de la recherche : ${view.total ?? '—'} société(s)`
          : `Les ${view.rows.length} positions les plus importantes sur ${view.total ?? '—'}`}
      </div>
      {view.rows.length === 0 ? (
        <div className="mt-2 text-[12px]" style={{ color: C.textSecondary }}>
          {SP_EMPTY_SEARCH}
        </div>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr style={{ color: C.textTertiary }}>
                <th className="text-left font-normal py-1 pr-3">Société</th>
                <th className="text-left font-normal py-1 pr-3">Registre</th>
                <th className="text-right font-normal py-1 pr-3">Part du capital</th>
                <th className="text-right font-normal py-1">Depuis le</th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((r) => (
                <tr key={r.key} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                  <td className="py-1 pr-3" style={{ color: C.textPrimary }}>
                    {r.issuer}
                    <div className="text-[10px] font-mono font-tabular" style={{ color: C.textTertiary }}>
                      {r.isin}
                    </div>
                  </td>
                  <td className="py-1 pr-3" style={{ color: C.textSecondary }}>
                    {r.country}
                  </td>
                  <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>
                    {r.pctText}
                  </td>
                  <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textSecondary }}>
                    {r.dateText}
                    {r.publishedText && (
                      <div className="text-[10px]" style={{ color: C.textTertiary }}>
                        publié le {r.publishedText}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view.truncated && searching && (
        <div className="mt-1 text-[11px]" style={{ color: C.textTertiary }}>
          Liste coupée aux {view.rows.length} premières : précisez le nom.
        </div>
      )}
      <ul className="mt-3 space-y-0.5 text-[11px] leading-relaxed" style={{ color: C.textSecondary }}>
        {SP_CAVEATS.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <SectionFooter
        source={view.source}
        extra={view.registers.map((r) => `${r.country} : ${r.text}`).join(' · ')}
      />
    </Card>
  );
}
