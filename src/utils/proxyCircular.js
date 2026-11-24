/**
 * Ce que la circulaire de vote balise encore (R42-2), lu sur le corps de
 * `/governance` après le back #525 : politique de trading des initiés,
 * calendrier des attributions (règle 402(x)), composition du groupe de pairs.
 *
 * Aucune requête de plus : les trois blocs sont dans `data`, à côté du pay
 * ratio. Rien n'est recalculé ni trié ici.
 *
 * Règles (mesurées au back, R42-0 / R42-1a) :
 *  - un drapeau est un TRI-ÉTAT : `true` et `false` sont des valeurs
 *    publiées, `null` veut dire « non balisé », jamais « non » ;
 *  - le tableau 402(x) est servi tel que balisé : texte publié (un NOM chez
 *    TMDX, une DATE en texte chez JNJ) et date du FAIT — il n'y a pas de date
 *    d'attribution, on n'en déduit pas ;
 *  - `market_price_change_as_tagged` vaut 3.47 chez TMDX et 0.0057 chez JNJ :
 *    unité non tranchée par le back, jamais convertie, jamais suffixée « % ».
 */

export const CIRCULAR_FLAGS = [
  'mnpi_considered',
  'dates_predetermined',
  'mnpi_disclosure_timed_for_comp_value',
];

const KNOWN_STATUSES = new Set(['published', 'none_declared', 'not_tagged']);

// `=== true` / `=== false` : toute autre valeur (y compris la chaîne "false")
// n'affirme rien.
export function triState(value) {
  if (value === true) return true;
  if (value === false) return false;
  return null;
}

function isObject(value) {
  return value !== null && typeof value === 'object';
}

function num(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function text(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/**
 * `data` = le `data` de l'enveloppe `/governance` (ou le normalisé brut).
 *
 * `served: false` quand le corps vient d'un back d'avant #525 (aucune des trois
 * clés) : le bloc ne rend rien, plutôt que d'afficher « non balisé » partout —
 * ce serait une affirmation sur la circulaire, pas sur le serveur.
 */
export function circularView(data) {
  if (!data || typeof data !== 'object') return { served: false };
  const has = (k) => Object.prototype.hasOwnProperty.call(data, k);
  if (!has('insider_trading_policy') && !has('award_timing') && !has('peer_group_composition')) {
    return { served: false };
  }

  const degraded = Array.isArray(data.counters?.degraded_fields) ? data.counters.degraded_fields : [];
  // L'instance XBRL n'a pas pu être lue : les trois blocs sont null, et rien
  // n'est affirmé sur la circulaire.
  const unreadable = degraded.includes('circular_facts');

  const policy = data.insider_trading_policy;
  const timing = data.award_timing;
  const peers = data.peer_group_composition;

  const rawStatus = timing ? text(timing.awards_close_to_mnpi_status) : null;
  const rows = Array.isArray(timing?.awards_close_to_mnpi)
    ? timing.awards_close_to_mnpi.map((r, i) => ({
        key: `${r?.executive_member ?? 'membre'}-${r?.award_type_member ?? ''}-${r?.fact_date ?? ''}-${i}`,
        executiveMember: text(r?.executive_member),
        awardTypeMember: text(r?.award_type_member),
        publishedText: text(r?.published_text),
        factDate: text(r?.fact_date),
        exercisePrice: num(r?.exercise_price),
        grantDateFairValue: num(r?.grant_date_fair_value),
        underlyingSecurities: num(r?.underlying_securities),
        marketPriceChangeAsTagged: num(r?.market_price_change_as_tagged),
      }))
    : null;

  return {
    served: true,
    unreadable,
    policyAdopted: policy ? triState(policy.adopted) : null,
    policyServed: isObject(policy),
    timingServed: isObject(timing),
    flags: CIRCULAR_FLAGS.map((key) => ({ key, value: timing ? triState(timing[key]) : null })),
    closeStatus: rawStatus,
    closeStatusKnown: rawStatus !== null && KNOWN_STATUSES.has(rawStatus),
    // Total SERVI : jamais recompté sur la liste (le back la borne à 20).
    closeTotal: timing ? num(timing.awards_close_to_mnpi_total) : null,
    closeRows: rows,
    peers: peers && text(peers.text)
      ? {
          text: peers.text,
          truncated: triState(peers.truncated),
          chars: num(peers.chars),
        }
      : null,
  };
}

/**
 * Nombre tel que balisé, sans décimales imposées ni unité : 3.47 → « 3,47 »,
 * 0.0057 → « 0,0057 ». Six décimales au plus, aucune multiplication.
 */
export function formatAsTagged(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 6 }).format(value);
}
