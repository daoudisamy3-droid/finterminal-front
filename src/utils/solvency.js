/**
 * Bloc « Solidité financière — comptes publiés » de l'onglet Valorisation
 * (R3-2), vue PURE du dernier exercice de `GET /ticker/{s}/quality?years=1`.
 *
 * ## Pourquoi ce bloc remplace trois cases des cartes du haut
 *
 * « ROIC », « Dette / EBITDA » et « Couverture intérêts » lisaient dans
 * `/ratios` trois noms de l'ancienne forme FMP (`returnOnCapital…`,
 * `netDebtToEBITDA`, `interestCoverage`) que la source servie ne porte pas :
 * mesuré par le back le 2026-11-16 (`docs/phase0/ratios-solidite.md` §0), les
 * trois étaient « — » sur toute cotation, sans raison. Le back calcule
 * désormais les trois ratios dans `/quality` (`years[].solvency`, back #259) à
 * côté du ROIC, avec un statut et une raison : c'est ici qu'ils se lisent.
 *
 * ## `status` AVANT `value`, par `scoreView`
 *
 * La lecture d'un bloc passe par `scoreView` de l'onglet Qualité, le seul
 * endroit qui lise `value` : une valeur n'est affichée que sous `computed`, et
 * un `null` porte sa raison traduite ou ses postes manquants — jamais un tiret
 * nu. Une dette nette NÉGATIVE et une couverture NÉGATIVE sont des mesures,
 * affichées avec une phrase, jamais colorées.
 *
 * ## Les montants sont dans la devise des COMPTES
 *
 * `data.currency` de `/quality` est la devise de publication (RIO.L : USD pour
 * une cotation en pence). Aucune conversion, aucune arithmétique : EBITDA,
 * dette brute et dette nette sont les montants servis.
 */

import { formatLargeAmount } from './analysts.js';
import { formatDateShort } from './date.js';
import { isMissing, scoreView } from './quality.js';
import { currentDebtBasisLabel, qualityReasonLabel } from '../components/quality/labels.js';
import {
  CURRENT_DEBT_NOT_REPORTED_TEXT,
  NEGATIVE_COVERAGE_NOTE,
  NET_CASH_NOTE,
  ROIC_ROW,
  SOLVENCY_ROWS,
} from '../components/valuation/solvencyLabels.js';

function row(def, block, definitions) {
  const s = scoreView(block ?? null, def.unit);
  let note = null;
  if (s.shown && s.value < 0) {
    if (def.key === 'net_debt_to_ebitda') note = NET_CASH_NOTE;
    if (def.key === 'interest_coverage') note = NEGATIVE_COVERAGE_NOTE;
  }
  return {
    key: def.key,
    label: def.label,
    unit: def.unit,
    // Formule LUE dans le payload (`definitions`), jamais recopiée. Rendue en
    // police mono, qui n'a pas de glyphe pour U+2212 : moins ASCII.
    formula: (definitions?.[block?.definition ?? def.key]?.formula ?? null)?.replace(/−/g, '-') ?? null,
    ...s,
    note,
    // Une absence se dit toujours : raison traduite, sinon postes manquants,
    // sinon le statut seul. `reasonCode` garde le code pour le contrôle.
    reasonCode: block?.reason ?? null,
    absenceText: s.shown ? null : s.reason ?? (s.missing ? `Poste manquant : ${s.missing}.` : null),
  };
}

/**
 * Prend la sortie de `qualityView` (même hook, même normaliseur que l'onglet
 * Qualité) et rend :
 * - `null` tant qu'il n'y a rien ;
 * - `{state: 'unavailable', …}` tel quel (refus du serveur, phrase servie) ;
 * - `{state: 'empty'}` : 200 sans exercice ;
 * - `{state: 'content', rows, roic, amounts, debt, …}`.
 */
export function solvencyView(view) {
  if (!view) return null;
  if (view.state === 'unavailable') return view;
  if (view.state !== 'content' || !Array.isArray(view.years) || view.years.length === 0) {
    return { state: 'empty' };
  }
  // `years=1` : le back sert le plus récent ; on ne trie rien.
  const year = view.years[0];
  const sol = year.solvency ?? null;
  const defs = view.definitions ?? {};
  const currency = view.currency ?? null;
  const amount = (v) => (isMissing(v) ? '—' : formatLargeAmount(v, currency));

  return {
    state: 'content',
    fiscalYear: year.fiscal_year ?? null,
    periodEndText: year.fiscal_period_end ? formatDateShort(year.fiscal_period_end) : null,
    currency,
    sourceLine: view.sourceLine ?? null,
    // Un payload d'avant #259 n'a pas de bloc : on le dit, on n'invente rien.
    solvencyServed: sol !== null,
    rows: SOLVENCY_ROWS.map((def) => row(def, sol?.[def.key], defs)),
    roic: row(ROIC_ROW, year.roic, defs),
    amounts: [
      { key: 'ebitda', label: 'EBITDA', value: sol?.ebitda ?? null, text: amount(sol?.ebitda) },
      { key: 'gross_debt', label: 'Dette brute', value: sol?.gross_debt ?? null, text: amount(sol?.gross_debt) },
      { key: 'net_debt', label: 'Dette nette', value: sol?.net_debt ?? null, text: amount(sol?.net_debt) },
    ],
    // La dette courante : publiée en total, en composante seule (borne
    // basse), ou non publiée — comptée 0 ET nommée par le back.
    debt: {
      basis: sol?.current_debt_basis ?? null,
      reason: sol?.current_debt_reason ?? null,
      text:
        currentDebtBasisLabel(sol?.current_debt_basis) ??
        (sol?.current_debt_reason === 'current_debt_not_reported'
          ? CURRENT_DEBT_NOT_REPORTED_TEXT
          : qualityReasonLabel(sol?.current_debt_reason)),
    },
    notApplicable: SOLVENCY_ROWS.every((def) => sol?.[def.key]?.status === 'not_applicable'),
    notApplicableText: qualityReasonLabel(sol?.interest_coverage?.reason ?? null),
  };
}
