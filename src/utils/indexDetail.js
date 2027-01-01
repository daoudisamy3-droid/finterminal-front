/**
 * Marchés › Indices — un indice en détail sur tout son historique (F192).
 *
 * Lit `GET /api/v1/markets/indices/{symbol}` (back R89-1c), servie par le même
 * moteur que le détail d'un secteur : ce module reprend `sectorDetailView` et
 * n'ajoute que ce qui diffère. Rien n'est calculé ici, chaque chiffre est SERVI.
 *
 * Ce qui diffère, et chaque point vient de la Phase 0 du back
 * (`docs/phase0/detail-indice.md`) :
 *   - la base : « cours de l'indice, dividendes non réinvestis » (24 850 séances
 *     comparées sur ^GSPC entre clôture ajustée et brute, 0 écart) — jamais la
 *     phrase des ETF sectoriels, qui réinvestissent leurs distributions ;
 *   - le panneau : douze indices de COURS, le VIX exclu (une volatilité, pas le
 *     prix d'un panier) ;
 *   - la note de saisonnalité servie (six indices sur douze, essais non
 *     indépendants), rendue telle quelle.
 */

import { formatNumber } from './format.js';
import { sectorDetailView } from './sectorDetail.js';
import { ROLLING_KEYS } from '../components/markets/sectorPerformance/sectorDetailLabels.js';
import { INDEX_DETAIL_REASON_LABELS } from '../components/markets/indices/indexDetailLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Les douze indices de cours que la route sert, sans l'accent circonflexe (la
 * route l'accepte sans, et l'adresse reste lisible : `?indice=GSPC`). Un test
 * les confronte à `valid_symbols`, servi par le 422 réel de la route.
 */
export const INDEX_DETAIL_CODES = [
  'GSPC', 'IXIC', 'DJI', 'RUT', 'FCHI', 'GDAXI', 'FTSE', 'STOXX50E', 'N225', 'HSI', 'KS11', 'AXJO',
];

/**
 * Code d'une ligne de `/markets/indices` (symbole « ^GSPC ») tel que la route
 * du détail l'attend : « GSPC ». `null` hors des douze (le VIX compris) : son
 * nom reste alors un texte, et rien ne part au back.
 */
export function indexCode(item) {
  const code = typeof item?.symbol === 'string' ? item.symbol.replace(/^\^/, '').toUpperCase() : '';
  return INDEX_DETAIL_CODES.includes(code) ? code : null;
}

/** États : `pending`, `failed`, `none` (réponse sans chiffre), `ready`. */
export function indexDetailView(body, { isLoading = false, isError = false } = {}) {
  const view = sectorDetailView(body, { isLoading, isError });
  if (view.state === 'none') {
    return { ...view, reasonLabel: INDEX_DETAIL_REASON_LABELS[view.reason] ?? null };
  }
  if (view.state !== 'ready') return view;
  const data = body.data;
  return {
    ...view,
    indexName: data.index_name ?? null,
    sessions: isNum(data.sessions) ? data.sessions : null,
    // La courbe des rendements glissants ne garde qu'une fin d'année par point
    // (`sampling` servi) ; le tableau, lui, porte sur tous les mois.
    rollingSampled: ROLLING_KEYS.some((key) => data.rolling_returns?.[key]?.sampling),
    recoveryDays: isNum(data.drawdown?.peak_to_recovery_days) ? formatNumber(data.drawdown.peak_to_recovery_days, 0) : null,
  };
}
