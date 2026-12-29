/**
 * D'où vient la variation de valeur du livre fictif — `/fund/attribution` (F172).
 *
 * Logique PURE, sans React. Le back (S3-1, `pnl_attribution.py`) sépare,
 * séance par séance et ligne par ligne, la variation de valeur en euros en un
 * effet PRIX (le cours dans sa devise, au change de la veille) et un effet
 * CHANGE (le change, au cours du jour). L'identité est exacte : les deux
 * effets referment la variation, et le back sert le pire écart (`residual`)
 * pour que le contrôle se LISE plutôt que de se croire.
 *
 * ## Ce que l'écran s'interdit
 *
 * - juger : aucune teinte, aucune flèche, le signe porte le sens (comme le
 *   reste de la page, `check:fund`) ;
 * - combler une séance non décomposée par un zéro : elle est comptée et sa
 *   raison est dite. Un zéro SERVI (l'effet de change d'une ligne en euros)
 *   est une mesure et s'affiche « 0,00 € » ;
 * - retrier les lignes : l'ordre servi est gardé ;
 * - recalculer quoi que ce soit : tout chiffre affiché est un champ servi.
 */
import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import { FUND_EMPTY, FUND_MALFORMED, FUND_READY, readEnvelope, signedEur } from './fundBook.js';
import { FUND_ATTRIBUTION_REASONS } from '../components/fund/fundLabels.js';

const isMissing = (v) => v === null || v === undefined || Number.isNaN(v);

/** Les séances non décomposées, regroupées par raison : « 1 séance : première séance… ». */
export function unavailableText(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const counts = new Map();
  for (const item of list) {
    const reason = item?.reason ?? null;
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  const parts = [...counts.entries()].map(([reason, n]) => {
    const label = reason === null ? 'raison non servie' : FUND_ATTRIBUTION_REASONS[reason] ?? reason;
    return `${formatNumber(n, 0)} séance${n > 1 ? 's' : ''} : ${label}`;
  });
  return `Non décomposée${list.length > 1 ? 's' : ''} — ${parts.join(' ; ')}.`;
}

/**
 * Le contrôle de fermeture, tel que servi. `null` (rien décomposé) : rien à
 * dire. `false` : un défaut de calcul ou de données, jamais un effet de marché.
 */
export function closureText(summary) {
  if (!summary || summary.all_close === null || summary.all_close === undefined) return null;
  if (summary.all_close === true) {
    return 'Contrôle : sur chaque séance décomposée, effet du cours + effet du change = variation.';
  }
  const worst = isMissing(summary.max_abs_residual_eur)
    ? '—'
    : `${summary.max_abs_residual_eur.toExponential(2).replace('.', ',')} €`;
  return `Contrôle en échec : sur au moins une séance, les deux effets ne referment pas la variation (écart maximal ${worst}). C’est un défaut de calcul ou de données, pas un effet de marché.`;
}

function windowOf(sessions) {
  if (!Array.isArray(sessions) || sessions.length === 0) return null;
  const first = sessions[0]?.session_date;
  const last = sessions[sessions.length - 1]?.session_date;
  if (!first || !last) return null;
  return first === last
    ? `le ${formatDateShort(first)}`
    : `du ${formatDateShort(first)} au ${formatDateShort(last)}`;
}

function amounts(summary) {
  return {
    price: signedEur(summary.price_effect_eur),
    fx: signedEur(summary.fx_effect_eur),
    change: signedEur(summary.change_eur),
  };
}

function sessionsText(summary) {
  if (isMissing(summary.sessions) || isMissing(summary.attributed)) return '—';
  return `${formatNumber(summary.attributed, 0)} / ${formatNumber(summary.sessions, 0)}`;
}

/** Une ligne du livre : ses deux effets, sa fenêtre, ses séances manquantes. */
export function attributionLineView(line) {
  const summary = line.summary ?? {};
  return {
    key: line.position_id,
    symbol: line.symbol,
    currency: line.currency ?? '—',
    window: windowOf(line.sessions),
    sessions: sessionsText(summary),
    ...amounts(summary),
    unavailable: unavailableText(summary.unavailable),
    closure: summary.all_close === false ? closureText(summary) : null,
  };
}

/** L'ordre SERVI des lignes est gardé : celui du livre, par identifiant de position. */
export function attributionView(payload, { isLoading = false, isError = false } = {}) {
  const refusal = readEnvelope(payload, 'fund_attribution', { isLoading, isError });
  if (refusal) return refusal;
  const data = payload.data;
  if (!Array.isArray(data.lines) || !data.totals) return { state: FUND_MALFORMED };
  if (data.lines.length === 0) return { state: FUND_EMPTY };
  const totals = data.totals;
  return {
    state: FUND_READY,
    asOf: data.as_of ? formatDateShort(data.as_of) : null,
    lines: data.lines.map(attributionLineView),
    totals: { ...amounts(totals), sessions: sessionsText(totals) },
    closure: closureText(totals),
    // La convention n'est dite que si le back la sert telle quelle : le terme
    // croisé (cours ET change qui bougent ensemble) est rangé dans le change.
    convention:
      data.convention?.cross_term_belongs_to === 'fx_effect'
        ? 'L’effet du cours est compté au change de la veille, l’effet du change au cours du jour : la petite part due aux deux mouvements ensemble est rangée dans l’effet du change.'
        : null,
  };
}
