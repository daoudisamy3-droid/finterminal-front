/**
 * Libellés du bloc « Montants des comptes » de l'onglet Valorisation (R9-2),
 * sur le bloc `amounts` de `/ratios` (back #274). Une clé inconnue ne rend
 * rien : jamais un identifiant machine à l'écran.
 */

import { ttmReasonLabel } from './labels.js';

export const INFO_AMOUNTS_TITLE = 'Montants des comptes';

/**
 * Les six montants, dans l'ordre où ils se lisent : l'EV puis ses briques. Les
 * deux flux libres (F156, back D229) sont deux définitions : KO sert 14,3 Md $
 * et 4,3 Md $ le même jour.
 */
export const INFO_AMOUNT_ROWS = [
  { key: 'enterpriseValue', label: "Valeur d'entreprise" },
  { key: 'ebitda', label: 'EBITDA' },
  { key: 'freeCashflow', label: 'Flux de trésorerie libre' },
  {
    key: 'leveredFreeCashflow',
    label: 'Flux de trésorerie libre selon Yahoo',
    note: 'après charges financières, selon la formule de Yahoo : une autre définition',
  },
  { key: 'totalDebt', label: 'Dette totale' },
  { key: 'totalCash', label: 'Trésorerie' },
];

const FREE_CASH_FLOW_BASES = {
  sec_operating_cash_flow_minus_capex_ttm:
    'flux d’exploitation moins investissements, comptes déposés à la SEC',
};

/** Ce que mesure le flux servi. Une base inconnue garde son code. */
export function freeCashFlowBasisLabel(code) {
  return FREE_CASH_FLOW_BASES[code] ?? `base de calcul servie : ${code}`;
}

const FREE_CASH_FLOW_REASONS = {
  out_of_coverage: 'Pas de comptes déposés à la SEC pour ce titre.',
  entity_without_xbrl_facts: 'La SEC ne publie pas les comptes de cette société en données lisibles.',
  source_unavailable: 'La SEC n’a pas répondu à temps. À relire plus tard.',
};

/** Pourquoi le flux libre déposé manque (F156) ; un code inconnu reste écrit. */
export function freeCashFlowReasonLabel(code) {
  return FREE_CASH_FLOW_REASONS[code] ?? ttmReasonLabel(code) ?? 'Raison non précisée.';
}

/** Sous la carte Valorisation (F40) : le multiple servi est retenu. */
export const EV_EBITDA_NEGATIVE_BASE_NOTE = 'pas de multiple : EBITDA négatif';

export const FLOAT_LABEL= 'Actions en circulation librement échangeables (flottant)';
export const MOST_RECENT_QUARTER_LABEL = 'Dernier trimestre publié';
export const LAST_FISCAL_YEAR_END_LABEL = 'Dernier exercice clos le';

/** Raison servie dans `amounts.reason` → phrase. */
export const INFO_AMOUNTS_REASONS = {
  quote_and_financial_currency_differ:
    "Valeur d'entreprise non affichée : la source l'obtient en additionnant une capitalisation dans la devise de cotation et une dette et une trésorerie dans la devise des comptes, sans conversion. Le nombre qu'elle sert n'est dans aucune devise.",
  currency_unknown:
    "Devise des comptes non servie : aucun montant n'est affiché, plutôt que de la deviner. Le flottant, qui compte des actions, reste servi.",
};

/** Même raison, sous la ligne retenue : la phrase entière est dans le bandeau. */
export const INFO_AMOUNTS_REASONS_SHORT = {
  quote_and_financial_currency_differ: 'retenue : deux devises mêlées par la source',
  currency_unknown: 'retenu : devise des comptes non servie',
};

/** Un montant `null` qui n'est pas retenu par le back : la source ne l'a pas servi. */
export const NOT_SERVED_TEXT = 'non servi par la source';

export const FLOAT_EXCEEDS_NOTE =
  "Le flottant servi dépasse le nombre d'actions en circulation : les deux chiffres ne portent pas sur le même périmètre (par exemple une seule des sociétés d'un groupe à deux cotations). Aucune part flottante n'est calculée.";

export const INFO_AMOUNTS_BASIS_NOTE =
  'Montants tels que Yahoo Finance les sert, dans la devise des comptes, sans conversion ni recalcul, sauf le flux calculé sur les comptes déposés à la SEC. La valeur d’entreprise et l’EBITDA sont ceux dont dérivent les ratios EV/EBITDA et EV/Revenue de la carte Valorisation.';

export const INFO_AMOUNTS_NOT_SERVED =
  'Cette source ne sert pas les montants des comptes : ils ne sont lus que sur la voie Yahoo Finance.';

export const INFO_AMOUNTS_UNREACHABLE = 'Montants des comptes indisponibles : les ratios ne répondent pas.';

export function infoAmountsReasonLabel(code) {
  return INFO_AMOUNTS_REASONS[code] ?? null;
}

export function infoAmountsShortReasonLabel(code) {
  return INFO_AMOUNTS_REASONS_SHORT[code] ?? null;
}
