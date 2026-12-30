/**
 * Marchés › Indices — la part du volume hors bourse déclarée vendue à découvert
 * sur le S&P 500 (F182, back R72-2b `#1507`, `GET /markets/offexchange-short-share`).
 *
 * Rien n'est calculé ici : la part est SERVIE en fraction par séance, et le
 * front ne fait que la mettre en pour cent. Une séance `null` reste un trou
 * nommé par sa raison, jamais un zéro ni une valeur reportée. Aucun seuil,
 * aucune couleur de sens : la série n'est ni un volume d'achat ni un signal
 * (`not_a_purchase`, rendu tel quel).
 */
import { dayDisplay } from './marketsSectorPerformance';
import { formatNumber, formatPercent } from './format';

/** Pourquoi la route n'a rien à servir (`unavailable_reason`, enveloppe `source: "none"`). */
export const STORE_REASON_LABELS = {
  no_rows: 'le calcul du soir n’a encore écrit aucune séance',
  store_unreachable: 'la base du serveur ne répond pas',
};

/** Pourquoi une séance n'a pas de part (`null_reason`). */
export const NULL_REASON_LABELS = {
  coverage_below_98_percent: 'moins de 98 % des titres de l’indice lus ce jour-là',
  no_dollar_volume: 'aucun volume en dollars lu ce jour-là',
};

/** La part servie (fraction) écrite en pour cent, une décimale, sans signe. */
export function shareText(value) {
  return formatPercent(value, { decimals: 1, withSign: false });
}

function nullReasonText(code) {
  if (code == null) return null;
  return NULL_REASON_LABELS[code] ?? `raison servie, non traduite ici : ${code}`;
}

function coverageText(s) {
  if (!Number.isFinite(s?.covered) || !Number.isFinite(s?.members)) return null;
  return `${s.covered} titres lus sur ${s.members}`;
}

function sessionView(s) {
  const value = Number.isFinite(s?.value) ? s.value : null;
  const missingFinra = Array.isArray(s?.missing_finra) ? s.missing_finra : [];
  const missingClose = Array.isArray(s?.missing_close) ? s.missing_close : [];
  return {
    date: s?.session_date ?? null,
    day: dayDisplay(s?.session_date ?? null),
    value,
    // Pour le graphique : le pour cent, `null` gardé (la ligne s'interrompt).
    pct: value === null ? null : value * 100,
    text: shareText(value),
    nullReason: value === null ? nullReasonText(s?.null_reason ?? null) : null,
    coverage: coverageText(s),
    missingFinra,
    missingClose,
  };
}

/** La phrase de la mesure qui a validé la formule : des écarts agrégés seulement. */
export function validationSentence(v) {
  if (!v || !Number.isFinite(v.sessions)) return null;
  const from = dayDisplay(v.window?.from ?? null);
  const to = dayDisplay(v.window?.to ?? null);
  const window = from && to ? ` (du ${from} au ${to})` : '';
  const median = Number.isFinite(v.median_abs_gap_points)
    ? `écart médian ${formatNumber(v.median_abs_gap_points, 2)} point`
    : null;
  const max = Number.isFinite(v.max_abs_gap_points)
    ? `écart maximal ${formatNumber(v.max_abs_gap_points, 2)} point`
    : null;
  const gaps = [median, max].filter(Boolean).join(', ');
  return (
    `Formule vérifiée sur ${v.sessions} séances${window} contre le chiffre publié par l’auteur de la méthode` +
    (gaps ? ` : ${gaps}.` : '.')
  );
}

/** La source de la formule : le document et ses pages, et les passages cités. */
function formulaSource(sources) {
  const f = sources?.formula;
  if (!f?.document) return null;
  const pages = Array.isArray(f.pages) && f.pages.length ? `, p. ${f.pages.join(' et ')}` : '';
  return {
    document: `${f.document}${pages}`,
    quoted: Array.isArray(f.quoted) ? f.quoted : [],
  };
}

function sourcesSentence(sources) {
  const parts = [];
  if (sources?.volumes?.publisher) parts.push(`volumes ${sources.volumes.publisher}`);
  if (sources?.composition?.publisher) parts.push(`composition ${sources.composition.publisher}`);
  if (sources?.closes?.publisher) {
    const adj = sources.closes.adjusted === false ? ' non ajustées' : '';
    parts.push(`clôtures${adj} ${sources.closes.publisher}`);
  }
  return parts.length ? `Sources : ${parts.join(', ')}.` : null;
}

/**
 * Lecture de la réponse, dans l'ordre des quatre états : chargement, source
 * muette (`source: "none"`, sa raison), panne ou corps illisible, contenu.
 */
export function offExchangeShortShareView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (body && body.source === 'none' && body.data == null) {
    const code = body.unavailable_reason ?? null;
    return {
      state: 'none',
      reason: code == null ? null : STORE_REASON_LABELS[code] ?? `raison servie, non traduite ici : ${code}`,
    };
  }
  const d = body?.data;
  if (isError || !d || !Array.isArray(d.sessions)) return { state: 'failed' };

  const sessions = d.sessions.map(sessionView);
  const last = sessions.length ? sessions[sessions.length - 1] : null;
  return {
    state: 'ok',
    label: typeof d.label === 'string' ? d.label : null,
    sessions,
    last,
    firstDay: dayDisplay(d.first_session ?? null),
    lastDay: dayDisplay(d.last_session ?? null),
    count: Number.isFinite(d.sessions_count) ? d.sessions_count : sessions.length,
    nullSessions: sessions.filter((s) => s.value === null),
    // Titres manquants, séance par séance, là où il y en a : nommés, jamais comptés seuls.
    missing: sessions.filter((s) => s.missingFinra.length || s.missingClose.length),
    stale: d.stale === true,
    ageDays: Number.isFinite(d.age_days) ? d.age_days : null,
    staleAfter: Number.isFinite(d.stale_after_days) ? d.stale_after_days : null,
    notAPurchase: typeof d.not_a_purchase === 'string' ? d.not_a_purchase : null,
    formula: typeof d.formula === 'string' ? d.formula : null,
    formulaSource: formulaSource(d.sources),
    sources: sourcesSentence(d.sources),
    validation: validationSentence(d.validation),
    threshold: Number.isFinite(d.coverage_threshold) ? d.coverage_threshold : null,
  };
}
