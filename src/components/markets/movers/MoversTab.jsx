import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ListOrdered } from 'lucide-react';
import { EmptyState, ExpandableNote, LoadingSkeleton } from '../../ui';
import { useMarketsMovers } from '../../../hooks/useMarketsMovers';
import { formatCurrency, formatLargeNumber, formatNumber, formatPercent } from '../../../utils/format';
import {
  countLine,
  MOVER_SCREENS,
  moversView,
  SCREEN_PARAM,
  screenFromParam,
  sessionLines,
} from '../../../utils/marketsMovers';
import SymbolLink from './SymbolLink';

const HEADS = ['Rang', 'Titre', 'Place', 'Cours', 'Variation de la séance', 'Volume de la séance', 'Volume moyen 3 mois', 'Capitalisation'];

/**
 * De quelle séance parle l'écran (F97), en tête : un lundi matin, les
 * variations sont celles du vendredi. Date servie par le back, jamais calculée.
 */
function SessionBox({ session }) {
  const { title, details } = sessionLines(session);
  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-1">
      <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      {details.map((line) => (
        <p key={line} className="text-xxs text-text-secondary">
          {line}
        </p>
      ))}
    </section>
  );
}

function ScreenPicker({ active, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Écran">
      {MOVER_SCREENS.map((s) => {
        const isActive = s.key === active;
        return (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(s.key)}
            className={`px-3 h-8 rounded-btn border text-xs transition-colors ${
              isActive
                ? 'border-border-hover bg-bg-hover text-text-primary font-semibold'
                : 'border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

/** Le filtre, AVANT le tableau : sans lui le classement trompe. */
function FilterBox({ filters, screenLabel, screen }) {
  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-2">
      <h3 className="text-sm font-semibold text-text-primary">
        Filtre appliqué par Yahoo{screenLabel ? ` à « ${screenLabel} »` : ''}
      </h3>
      {filters.served ? (
        <ul className="text-xs text-text-secondary list-disc pl-5 space-y-0.5">
          {filters.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-text-secondary">
          Le filtre de cet écran n’est pas servi : ce classement ne dit pas parmi quels titres il est fait.
        </p>
      )}
      {filters.missingFloors.includes('price') && (
        <p className="text-xxs text-semantic-warning">
          Aucun plancher de cours dans ce filtre : des titres à quelques dollars peuvent y figurer.
        </p>
      )}
      {filters.missingFloors.includes('market_cap') && (
        <p className="text-xxs text-semantic-warning">
          Aucun plancher de capitalisation : les premières lignes peuvent être de très petites sociétés,
          dont le cours bouge beaucoup sur peu d’échanges.
        </p>
      )}
      {screen === 'most_shorted_stocks' && (
        <p className="text-xxs text-text-tertiary">
          La part vendue à découvert n’est pas servie par cet écran : seul le rang de Yahoo l’est. Les
          positions déclarées d’un titre, datées, se lisent dans sa fiche, onglet Smart Money.
        </p>
      )}
    </section>
  );
}

function MoversTable({ rows, mixed }) {
  // Plusieurs séances (ou des lignes sans date) dans l'écran : chaque ligne dit la sienne.
  const heads = mixed ? [...HEADS, 'Séance'] : HEADS;
  return (
    <div className="w-full overflow-x-auto border border-border rounded-card">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border">
            {heads.map((head) => (
              <th
                key={head}
                className="text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 text-left whitespace-nowrap"
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.rank}-${r.symbol}`} className="border-b border-border last:border-b-0 align-top">
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-tertiary">{r.rank}</td>
              <td className="py-2 px-3 text-xs text-text-primary">
                <SymbolLink symbol={r.symbol} />
                {r.name && <span className="block text-xxs text-text-tertiary">{r.name}</span>}
              </td>
              <td className="py-2 px-3 text-xxs text-text-secondary whitespace-nowrap">{r.exchange ?? '—'}</td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-primary whitespace-nowrap">
                {formatCurrency(r.price, r.currency)}
              </td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-primary whitespace-nowrap">
                {formatPercent(r.changePercent, { alreadyPercent: true })}
              </td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary whitespace-nowrap">
                {formatNumber(r.volume, 0)}
              </td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary whitespace-nowrap">
                {formatNumber(r.averageVolume3m, 0)}
              </td>
              <td className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary whitespace-nowrap">
                {/* En dollars par le NOM du champ servi (`market_cap_usd`). */}
                {formatLargeNumber(r.marketCapUsd, '$')}
              </td>
              {mixed && (
                <td
                  className="py-2 px-3 font-mono font-tabular text-[13px] text-text-secondary whitespace-nowrap"
                  title={r.sessionDateMissing ?? undefined}
                >
                  {r.sessionDate ?? '—'}
                  {r.sessionDate === null && r.sessionDateMissing && (
                    <span className="block font-sans text-xxs text-text-tertiary">{r.sessionDateMissing}</span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Marchés › Mouvements du jour. Un écran à la fois, une requête par écran ; le
 * filtre servi passe avant le classement, l'ordre est celui de Yahoo.
 */
export default function MoversTab() {
  // L'écran vit dans l'adresse (F2-b) : avant, un `useState` le perdait au
  // rechargement et un lien copié rouvrait toujours les hausses. `replace` : un
  // changement d'écran ne remplit pas l'historique du navigateur.
  const [params, setParams] = useSearchParams();
  const screen = screenFromParam(params.get(SCREEN_PARAM));
  const setScreen = (key) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set(SCREEN_PARAM, key);
        return next;
      },
      { replace: true }
    );
  const query = useMarketsMovers(screen);
  const view = useMemo(
    () => moversView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  let body;
  if (view.state === 'pending') {
    body = <LoadingSkeleton className="h-64" />;
  } else if (view.state === 'failed') {
    body = (
      <EmptyState
        icon={ListOrdered}
        title="Cet écran n’a pas pu être chargé"
        description="Les autres onglets de Marchés ne sont pas concernés : ils viennent d’autres requêtes."
      />
    );
  } else if (view.state === 'none') {
    body = (
      <EmptyState
        icon={ListOrdered}
        title="Écran indisponible pour l’instant"
        description={`${view.reason ?? 'Aucune donnée servie'}. Rouvrir l’écran plus tard relance la lecture.`}
      />
    );
  } else {
    body = (
      <div className="space-y-4">
        <SessionBox session={view.session} />
        <FilterBox filters={view.filters} screenLabel={view.screenLabel} screen={view.screen} />
        {view.state === 'empty' ? (
          <p className="text-xs text-text-secondary">
            Yahoo ne rend aucune ligne pour cet écran à cet instant. Ce n’est pas une panne, et le
            serveur ne garde pas une réponse vide : rouvrir l’écran relance la lecture.
          </p>
        ) : (
          <>
            <p className="text-xxs text-text-tertiary">
              {countLine(view)} · ordre de Yahoo, non retrié · {view.universe ?? 'univers non servi'}
            </p>
            <MoversTable rows={view.rows} mixed={view.session.mixed} />
          </>
        )}
        {view.disclaimer && <p className="text-xxs text-text-tertiary">{view.disclaimer}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ScreenPicker active={screen} onChange={setScreen} />
      {body}
      <ExpandableNote
        label="Comment lire cette page"
        items={[
          'Chaque écran est un classement de Yahoo fait parmi les seuls titres qui passent son filtre : le filtre est montré au-dessus du tableau.',
          'Une variation de séance est un constat, pas une indication de ce qu’il faudrait faire.',
          'La date de la séance est celle de la dernière cotation de chaque ligne, à l’heure de sa place : avant l’ouverture, c’est la séance précédente.',
          'La capitalisation est en dollars ; le cours est dans la devise servie pour chaque ligne.',
          'Cotations américaines seulement, relues au plus toutes les 15 minutes.',
        ]}
        numbered={false}
      />
    </div>
  );
}
