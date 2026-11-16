/**
 * Bloc `sec_entity` de `/profile` (back #264, R7-1) : l'identité que la SEC
 * déclare, lue sur le CIK de la table des symboles. Logique pure, aucun rendu.
 *
 * Le bloc est servi À CÔTÉ de `data` (l'enveloppe, pas le profil FMP ou
 * `.info`) : `extractProfile` le recopie sous `secEntity`. Trois issues :
 *
 *   absent   le payload ne porte pas la clé (serveur d'avant #264) : rien.
 *   refused  `sec_entity: null` + raison servie, une phrase par raison ; une
 *            raison inconnue garde son code, jamais une phrase inventée.
 *   content  les champs tels que servis. `sic` reste une CHAÎNE (« 0100 »
 *            reste « 0100 ») ; une fin d'exercice ne se suppose jamais en
 *            décembre (TTAN clôt au 31 janvier) ; un champ `null` dit qu'il
 *            n'est pas déclaré (SPY : ni SIC ni statut), jamais un tiret nu.
 */
import {
  FILER_CATEGORY_LABELS,
  FISCAL_YEAR_END_UNPARSED,
  LISTINGS_REASONS,
  NOT_DECLARED,
  NO_LISTING,
  SEC_ENTITY_REASONS,
} from '../components/overview/secEntityLabels.js';

const ISO_RECURRING = /^--(\d{2})-(\d{2})$/;

const MONTH_DAY = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** `--MM-DD` → « 31 janvier » ; `null` si la forme diffère. */
export function fiscalYearEndText(iso) {
  const m = typeof iso === 'string' ? ISO_RECURRING.exec(iso) : null;
  if (!m) return null;
  // 2000 est bissextile : un exercice clos le 29 février se lit sans glisser.
  const d = new Date(Date.UTC(2000, Number(m[1]) - 1, Number(m[2])));
  if (d.getUTCMonth() !== Number(m[1]) - 1) return null;
  return MONTH_DAY.format(d);
}

function filerCategoryRow(list) {
  if (!Array.isArray(list) || list.length === 0) {
    return { text: NOT_DECLARED, declared: false, served: null };
  }
  return {
    text: list.map((c) => FILER_CATEGORY_LABELS[c] ?? c).join(' · '),
    declared: true,
    served: list.join(' · '),
  };
}

function listingsRow(pairs, reason) {
  if (pairs === null || pairs === undefined) {
    return {
      text: null,
      declared: false,
      reasonCode: reason ?? null,
      reasonText: (reason && LISTINGS_REASONS[reason]) ?? null,
    };
  }
  if (pairs.length === 0) return { text: NO_LISTING, declared: false, reasonCode: null, reasonText: null };
  return {
    text: pairs.map((p) => `${p.ticker ?? '—'} (${p.exchange ?? '—'})`).join(' · '),
    declared: true,
    reasonCode: null,
    reasonText: null,
  };
}

export function secEntityView(profile) {
  if (!profile) return null;
  if (!profile.secEntityServed) return { state: 'absent' };

  const block = profile.secEntity;
  if (!block) {
    const code = profile.secEntityUnavailableReason ?? null;
    return {
      state: 'refused',
      reasonCode: code,
      reasonText: (code && SEC_ENTITY_REASONS[code]) ?? null,
      retryable: code === 'source_unavailable',
    };
  }

  const sic = block.sic ?? null;
  const fyeText = fiscalYearEndText(block.fiscal_year_end_iso);
  const fyeRaw = block.fiscal_year_end ?? null;
  const category = filerCategoryRow(block.filer_category);
  const listings = listingsRow(block.listings, block.listings_unavailable_reason);

  return {
    state: 'content',
    rows: [
      {
        key: 'sic',
        text: sic === null ? NOT_DECLARED : [sic, block.sic_description].filter((x) => x != null).join(' — '),
        declared: sic !== null,
        mono: sic !== null,
      },
      { key: 'filer_category', text: category.text, declared: category.declared, title: category.served },
      {
        key: 'fiscal_year_end',
        text: fyeText ?? (fyeRaw === null ? NOT_DECLARED : `${fyeRaw} (${FISCAL_YEAR_END_UNPARSED})`),
        declared: fyeRaw !== null,
        title: fyeRaw,
      },
      {
        key: 'listings',
        text: listings.text,
        declared: listings.declared,
        reasonCode: listings.reasonCode,
        reasonText: listings.reasonText,
      },
      {
        key: 'state_of_incorporation',
        text: block.state_of_incorporation ?? NOT_DECLARED,
        declared: block.state_of_incorporation != null,
        mono: block.state_of_incorporation != null,
      },
    ],
    cik: block.cik ?? null,
    cikBasis: block.cik_basis ?? null,
    source: block.source ?? null,
  };
}
