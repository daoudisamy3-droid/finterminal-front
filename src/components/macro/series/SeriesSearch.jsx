import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { useMarketColors } from '../../markets/colors';
import { DataUnavailable } from '../../ui';
import { useMacroSeriesSearch } from '../../../hooks/useMacroSeriesSearch';
import { formatDateShort } from '../../../utils/date';
import { seriesErrorText } from '../../../utils/macroSeries';
import { normalizeQuery, readSeriesSearch, seriesHref, staleText, summaryText } from '../../../utils/seriesSearch';
import { Card, SectionSkeleton } from '../SectionShell';

const COLUMNS = ['Série (titre de FRED)', 'Fréquence', 'Unité', 'Saisonnalité', 'Dernière observation', 'Lecture'];

function Row({ row, search }) {
  const C = useMarketColors();
  return (
    <tr style={{ borderTop: `0.5px solid ${C.cardBorder}`, color: C.textSecondary }}>
      <td className="py-1 pr-3 min-w-[220px]">
        <span lang="en" style={{ color: C.textPrimary }}>
          {row.title ?? 'titre non servi'}
        </span>{' '}
        <span className="font-mono text-[10px]" style={{ color: C.textTertiary }} data-testid="series-id">
          {row.id}
        </span>
      </td>
      <td className="py-1 pr-3">{row.frequency ?? 'non servie'}</td>
      <td className="py-1 pr-3" lang="en">
        {row.units ?? '—'}
      </td>
      <td className="py-1 pr-3">{row.adjustment ?? 'non servie'}</td>
      <td className="py-1 pr-3 whitespace-nowrap font-mono font-tabular">{row.end ? formatDateShort(row.end) : 'non servie'}</td>
      <td className="py-1">
        {row.reading === 'open' ? (
          <Link to={{ search: seriesHref(search, row.seriesKey) }} replace className="underline" style={{ color: C.textPrimary }} aria-label={`Ouvrir ${row.title ?? row.id}`}>
            Ouvrir
          </Link>
        ) : (
          <span style={{ color: C.textTertiary }}>
            {row.reading === 'not_in_menu' ? 'Servie, mais absente du menu de cet écran' : 'Pas servie par le terminal'}
          </span>
        )}
      </td>
    </tr>
  );
}

/**
 * Macro › Séries (F59) — chercher une série FRED par mots. La question part à la
 * demande, jamais à la frappe ; aucune valeur n'est lue ici, seule la fiche de
 * chaque série. Ordre de FRED, jamais retrié.
 */
export default function SeriesSearch() {
  const C = useMarketColors();
  const [search] = useSearchParams();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const query = useMacroSeriesSearch(asked);
  const view = query.data ? readSeriesSearch(query.data) : null;

  const send = (event) => {
    event.preventDefault();
    const q = normalizeQuery(text);
    if (!q) return;
    // La même question après une panne se repose ; sinon le cache répond.
    if (q === asked && (query.isError || view?.state === 'unavailable')) query.refetch();
    else setAsked(q);
  };

  const sentence = (words) => (
    <p className="mt-3 text-[13px]" style={{ color: C.textSecondary }}>
      {words}
    </p>
  );

  let body = null;
  if (!asked) body = null;
  else if (query.isLoading) {
    body = (
      <div className="mt-3" data-testid="series-search-loading">
        <SectionSkeleton height={120} />
      </div>
    );
  } else if (view?.state === 'unavailable') {
    body = sentence('FRED n’est pas configuré ou ne répond pas : la recherche n’a rien lu.');
  } else if (query.isError) body = sentence(seriesErrorText(query.error));
  else if (view?.state === 'malformed') body = <DataUnavailable reason="Réponse illisible : les séries trouvées n’ont pas pu être lues." />;
  else if (view?.state === 'empty') body = sentence(`FRED ne trouve aucune série pour « ${asked} ».`);
  else if (view) {
    const stale = staleText(view.stale);
    body = (
      <>
        {sentence(summaryText(view))}
        {stale && (
          <p className="mt-1 text-[11px]" style={{ color: C.textTertiary }}>
            {stale}
          </p>
        )}
        <div className="mt-2 max-h-80 overflow-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr style={{ color: C.textTertiary }}>
                {COLUMNS.map((c) => (
                  <th key={c} className="text-left font-normal py-1 pr-3">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.rows.map((row) => (
                <Row key={row.id} row={row} search={search} />
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  return (
    <div className="mb-4" data-testid="series-search">
      <Card>
        <form onSubmit={send} className="flex flex-wrap items-end gap-2" role="search">
          <label className="flex flex-col gap-1 flex-1 min-w-[200px]">
            <span className="text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textSecondary }}>
              Mots cherchés, en anglais
            </span>
            <input
              type="search"
              value={text}
              maxLength={200}
              onChange={(e) => setText(e.target.value)}
              placeholder="WTI crude oil price"
              className="w-full text-[12px] px-2 py-1.5 rounded-lg"
              style={{ backgroundColor: C.cardBg, border: `0.5px solid ${C.cardBorder}`, color: C.textPrimary }}
            />
          </label>
          <button type="submit" className="text-[12px] px-3 py-1.5 rounded-lg" style={{ border: `0.5px solid ${C.cardBorder}`, color: C.textPrimary }}>
            Chercher
          </button>
        </form>
        <p className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
          Recherche chez FRED (séries américaines et internationales) : aucune valeur n’est lue ici, et le terminal n’ouvre
          qu’une partie des séries trouvées.
        </p>
        {body}
      </Card>
    </div>
  );
}
