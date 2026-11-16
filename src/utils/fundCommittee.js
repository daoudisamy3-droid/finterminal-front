/**
 * Comité noté de l'équipe du fonds — `/fund/committee`, `/fund/committee/scores`
 * et `/fund/committee/ranking`.
 *
 * Logique PURE, sans React : `npm run check:fund-committee` la rejoue sur des
 * payloads sortis des vraies routes du back (`scripts/fixtures/fund_committee_2026_11_16.json`).
 *
 * ## Seul `frozen` porte un verdict
 *
 * Cinq états servis. `pending`, `unresolved`, `awaiting_pass` et `unknown` sont
 * calculés à la lecture : aucun rendement ni aucune réussite n'en est lu, même
 * si le payload en portait un. `awaiting_pass` est le piège : la règle
 * trancherait déjà, mais la source peut encore réviser la série avant le
 * passage du soir, et un verdict lu dans la journée ne serait pas celui qui
 * compte. `unresolved` n'est pas un échec de l'affirmation.
 *
 * ## Trois réponses distinctes, toutes en 200
 *
 * Même enveloppe que le livre (`readEnvelope`) : base muette (`source: "none"`),
 * comité vide (l'état de la production au 2026-11-16), des lignes.
 *
 * ## Ce que l'écran ne fait pas
 *
 * Aucun tri : les affirmations dans l'ordre servi (plus récente d'abord), les
 * agents dans l'ordre servi (le plus soldé ou le plus joué d'abord). Trier par
 * taux ou par force ferait un palmarès que le back refuse de servir comme tel
 * (`independence` le dit dans le payload). Aucun seuil écrit ici : 25 soldes et
 * 100 parties arrivent dans `observations_required`.
 */
import { formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import { FUND_EMPTY, FUND_MALFORMED, FUND_READY, metricView, readEnvelope } from './fundBook.js';
import { servedStamp } from './fundProposals.js';
import { pendingText } from './riskMetrics.js';
import {
  COMMITTEE_FIT_REASONS,
  COMMITTEE_HOLDS,
  COMMITTEE_SIDES,
  COMMITTEE_STATES,
  COMMITTEE_STATE_REASONS,
  COMMITTEE_STRENGTH_REASONS,
  COMMITTEE_VARIABLES,
} from '../components/fund/fundLabels.js';

const isMissing = (v) => v === null || v === undefined || Number.isNaN(v);
const plural = (n, word) => `${formatNumber(n, 0)} ${word}${n > 1 ? 's' : ''}`;
const day = (raw) => (typeof raw === 'string' && raw.length >= 10 ? formatDateShort(raw.slice(0, 10)) : '—');

/**
 * « Rendement total ≥ -4,00 % à 30 j ». Le seuil est en POINTS de pourcentage
 * (`-4.0` veut dire -4 %), d'où `alreadyPercent`. Une variable ou une unité que
 * cette table ne connaît pas ne donne AUCUNE phrase : affirmer « rendement » sur
 * une autre grandeur serait faux.
 */
export function claimText(claim) {
  const variable = COMMITTEE_VARIABLES[claim.variable] ?? null;
  if (!variable || claim.unit !== 'percent') return null;
  const cmp = { '>=': '≥', '<=': '≤' }[claim.comparator];
  if (!cmp || isMissing(claim.threshold)) return null;
  const horizon = isMissing(claim.horizon_days) ? '' : ` à ${formatNumber(claim.horizon_days, 0)} j`;
  return `${variable} ${cmp} ${formatPercent(claim.threshold, { alreadyPercent: true })}${horizon}`;
}

/** Une ligne servie. Le verdict n'est lu QUE sous `frozen`. */
export function entryView(entry) {
  const claim = entry.claim ?? {};
  const frozen = entry.state === 'frozen' && entry.verdict;
  const v = frozen ? entry.verdict : null;
  return {
    key: claim.id,
    stamp: servedStamp(claim.recorded_at),
    symbol: claim.symbol ?? '—',
    agent: claim.agent ?? '—',
    sideLabel: COMMITTEE_SIDES[claim.side] ?? null,
    claim: claimText(claim),
    argument: claim.argument ?? null,
    notes: claim.notes ?? null,
    stateKey: entry.state,
    stateLabel: COMMITTEE_STATES[entry.state] ?? null,
    reason: entry.state_reason ? COMMITTEE_STATE_REASONS[entry.state_reason] ?? null : null,
    reasonRaw: entry.state_reason ?? null,
    verdict: v
      ? {
          holds: COMMITTEE_HOLDS[String(v.claim_holds)] ?? null,
          totalReturn: formatPercent(v.total_return_pct, { alreadyPercent: true }),
          window: `du ${day(v.base_session)} au ${day(v.end_session)}`,
        }
      : null,
    // Les dates que la règle connaît déjà, jamais un rendement.
    schedule:
      !frozen && entry.schedule
        ? {
            base: day(entry.schedule.base_session),
            maturity: day(entry.schedule.maturity_date),
          }
        : null,
  };
}

/** « 50 affirmations affichées sur 675 : … ». La coupe se dit avec les deux comptes. */
export function committeeWindowText(w) {
  if (!w) return null;
  const n = w.rows_returned;
  if (w.truncated) {
    const s = n > 1 ? 's' : '';
    return `${formatNumber(n, 0)} affirmation${s} affichée${s} sur ${formatNumber(w.rows_available, 0)} : les plus anciennes ne sont pas affichées.`;
  }
  return `${plural(n, 'affirmation')}, de la plus récente à la plus ancienne.`;
}

/** Les comptes par état, dans l'ordre de la table, sur la PAGE servie. */
export function countsText(counts) {
  if (!counts) return null;
  return Object.keys(COMMITTEE_STATES)
    .map((k) => `${formatNumber(counts[k] ?? 0, 0)} ${COMMITTEE_STATES[k].toLowerCase()}`)
    .join(' · ');
}

/** Lu dans `write_path`, jamais écrit en dur. Rien n'est affirmé sur un champ absent. */
export function committeeWritePathText(wp) {
  if (!wp || !('api_or_mcp_write' in wp)) return null;
  if (wp.api_or_mcp_write !== null) return null;
  return 'Aucune route ni aucun outil ne permet d’inscrire une affirmation ou de figer un verdict depuis l’extérieur : une ligne inscrite ne se réécrit pas.';
}

export function committeeView(payload, { isLoading = false, isError = false } = {}) {
  const refusal = readEnvelope(payload, 'committee_claim', { isLoading, isError });
  if (refusal) return refusal;
  const data = payload.data;
  if (!Array.isArray(data.entries) || !data.window || !data.counts) return { state: FUND_MALFORMED };
  const base = { writePath: committeeWritePathText(data.write_path) };
  if (data.entries.length === 0) return { ...base, state: FUND_EMPTY };
  return {
    ...base,
    state: FUND_READY,
    rows: data.entries.map(entryView),
    counts: countsText(data.counts),
    window: committeeWindowText(data.window),
    truncated: data.window.truncated === true,
  };
}

// --- Taux de réussite --------------------------------------------------------

const rate = (block) => metricView(block, 'fraction', 'verdicts figés');

export function scoresView(payload, { isLoading = false, isError = false } = {}) {
  const refusal = readEnvelope(payload, 'committee_verdict', { isLoading, isError });
  if (refusal) return refusal;
  const data = payload.data;
  if (!data.overall || !data.by_side || !Array.isArray(data.by_agent)) return { state: FUND_MALFORMED };
  const w = data.window ?? null;
  return {
    state: data.overall.observations > 0 ? FUND_READY : FUND_EMPTY,
    overall: { ...rate(data.overall), settled: data.overall.observations },
    bull: rate(data.by_side.BULL),
    bear: rate(data.by_side.BEAR),
    // L'ordre SERVI (le plus soldé d'abord), jamais retrié par taux.
    agents: data.by_agent.map((a) => ({
      agent: a.agent,
      settled: a.all?.observations ?? null,
      all: rate(a.all),
      bull: rate(a.by_side?.BULL),
      bear: rate(a.by_side?.BEAR),
    })),
    window:
      w && w.truncated
        ? `${plural(w.agents_returned, 'agent')} affiché${w.agents_returned > 1 ? 's' : ''} sur ${formatNumber(w.agents_available, 0)} : les moins soldés ne sont pas affichés.`
        : null,
    // Phrase du back, rendue telle quelle.
    independence: data.independence?.note ?? null,
  };
}

// --- Classement --------------------------------------------------------------

/** Une force : un nombre SANS unité, lu contre la moyenne des agents classés (somme nulle). */
function signed(value) {
  if (isMissing(value)) return '—';
  return `${value > 0 ? '+' : ''}${formatNumber(value, 2)}`;
}

export function strengthView(block) {
  if (!block) return { value: '—', note: null };
  if (isMissing(block.value)) {
    const pending = pendingText(block);
    if (pending) return { value: '—', note: pending.replace(' observations', ' parties') };
    const reason = block.unavailable_reason ?? null;
    return { value: '—', note: reason ? COMMITTEE_STRENGTH_REASONS[reason] ?? reason : null };
  }
  const se = isMissing(block.standard_error) ? null : `erreur-type ${formatNumber(block.standard_error, 2)}`;
  return { value: signed(block.value), note: se };
}

export function rankingView(payload, { isLoading = false, isError = false } = {}) {
  const refusal = readEnvelope(payload, 'committee_verdict', { isLoading, isError });
  if (refusal) return refusal;
  const data = payload.data;
  if (!data.fit || !data.games || !Array.isArray(data.by_agent)) return { state: FUND_MALFORMED };
  const fit = data.fit;
  const g = data.games;
  const reason = fit.unavailable_reason ?? null;
  const np = g.not_played ?? {};
  return {
    state: g.played > 0 ? FUND_READY : FUND_EMPTY,
    fitReason: reason ? COMMITTEE_FIT_REASONS[reason] ?? reason : null,
    games: `${plural(g.played, 'partie')} jouée${g.played > 1 ? 's' : ''} · ${formatNumber(g.decisive, 0)} décisive(s) · ${formatNumber(g.draws, 0)} nul(s)`,
    notPlayed:
      (np.one_side_frozen ?? 0) + (np.window_mismatch ?? 0) > 0
        ? `Comptés, jamais joués : ${formatNumber(np.one_side_frozen ?? 0, 0)} tirage(s) figé(s) d’un seul côté, ${formatNumber(np.window_mismatch ?? 0, 0)} sur deux fenêtres différentes.`
        : null,
    sideAdvantage: isMissing(fit.side_advantage)
      ? null
      : `${signed(fit.side_advantage)}${isMissing(fit.side_advantage_se) ? '' : ` (erreur-type ${formatNumber(fit.side_advantage_se, 2)})`}`,
    // L'ordre SERVI (le plus joué d'abord), jamais retrié par force.
    agents: data.by_agent.map((a) => ({
      agent: a.agent,
      games: formatNumber(a.games, 0),
      sides: `${formatNumber(a.as_bull, 0)} haussier · ${formatNumber(a.as_bear, 0)} baissier`,
      record: `${formatNumber(a.wins, 0)} gagnée(s) · ${formatNumber(a.losses, 0)} perdue(s) · ${formatNumber(a.draws, 0)} nul(s)`,
      strength: strengthView(a.strength),
    })),
    window:
      data.window && data.window.truncated
        ? `${plural(data.window.agents_returned, 'agent')} affiché${data.window.agents_returned > 1 ? 's' : ''} sur ${formatNumber(data.window.agents_available, 0)}.`
        : null,
    independence: data.independence?.note ?? null,
  };
}
