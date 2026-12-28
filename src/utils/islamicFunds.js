/**
 * `GET /ticker/{s}/islamic-funds` (back #507, corrigé par #510) : la présence
 * du titre dans les sept séries de fonds islamiques US (SPUS, HLAL, UMMA, les
 * quatre Amana), lue sur leur dernier N-PORT. Logique pure, aucun rendu.
 *
 * Toujours 200 pour un symbole (aucune gate US : RIO est dans Amana Developing
 * World) ; SEC injoignable → 503, qui remonte en erreur — une panne ne se lit
 * jamais « non détenu ». Quatre issues :
 *
 *   pending    la requête court ;
 *   failed     erreur réseau ou 503 ;
 *   malformed  corps sans liste de fonds ;
 *   content    les lignes, dans l'ORDRE SERVI, jamais retriées.
 *
 * `held` est un TRI-ÉTAT lu par `=== true` / `=== false` : `null` porte sa
 * raison servie (`held_unavailable_reason`). `percent_of_net_assets` est déjà
 * EN POUR CENT tel que déposé (0,1994 = 0,20 % de l'actif net) : rien n'est
 * multiplié. Les deux compteurs (`funds_answered`, `funds_holding`) sont
 * SERVIS, jamais recomptés ici.
 */
import {
  ISIN_REASONS,
  ISIN_SOURCES,
  ISLAMIC_FUNDS_MEANINGS,
  ROW_REASONS,
  UNITS,
} from '../components/halal/islamicFundsLabels.js';

import { formatPercent } from './format.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Part de l'actif net d'une ligne DÉTENUE (F171, Z1-11). Deux décimales
 * écrivaient 0,004 « 0,00 % » sur une ligne marquée détenue : un zéro affiché
 * à côté d'une présence. Sous 0,01 %, la part garde son premier chiffre
 * significatif (« 0,004 % ») ; au-delà, deux décimales comme avant
 * (EOG chez SPUS : 0,1994 → « 0,20 % »). Déjà en pour cent : rien n'est multiplié.
 */
export function netAssetsShareText(pct) {
  const opts = { alreadyPercent: true, withSign: false };
  if (pct === null || pct === undefined || !Number.isFinite(pct) || pct === 0 || Math.abs(pct) >= 0.01) {
    return formatPercent(pct, opts);
  }
  return formatPercent(pct, { ...opts, decimals: -Math.floor(Math.log10(Math.abs(pct))) });
}

function fundRow(f, i) {
  const held = f?.held === true ? true : f?.held === false ? false : null;
  const reason = held === null ? text(f?.held_unavailable_reason) : null;
  const units = text(f?.units);
  return {
    key: `${f?.series_id ?? 'x'}|${i}`,
    family: text(f?.family),
    symbols: Array.isArray(f?.fund_symbols) ? f.fund_symbols.filter((s) => text(s)) : [],
    seriesId: text(f?.series_id),
    form: text(f?.form),
    filingDate: text(f?.filing_date),
    reportDate: text(f?.report_date),
    accession: text(f?.accession_number),
    url: text(f?.url),
    netAssetsUsd: num(f?.net_assets_usd),
    equities: num(f?.equities),
    ageDays: num(f?.age_days),
    // Tri-état : seul `true` dit « ancien » ; `null` n'affirme rien.
    stale: f?.stale === true ? true : f?.stale === false ? false : null,
    held,
    reasonCode: reason,
    reasonText: (reason && ROW_REASONS[reason]) ?? null,
    // Lus seulement sur une ligne détenue : ailleurs le back sert `null`.
    percentOfNetAssets: held === true ? num(f?.percent_of_net_assets) : null,
    valueUsd: held === true ? num(f?.value_usd) : null,
    balance: held === true ? num(f?.balance) : null,
    unitsCode: held === true ? units : null,
    unitsText: held === true && units ? UNITS[units] ?? null : null,
  };
}

export function islamicFundsView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError) return { state: 'failed' };
  const d = response?.data;
  if (!d || !Array.isArray(d.funds)) return { state: 'malformed' };

  const isinReason = text(d.isin_unavailable_reason);
  const isinSource = text(d.isin_source);
  const meaning = text(d.meaning);
  return {
    state: 'content',
    source: text(response.source),
    symbol: text(d.symbol),
    asOf: text(d.as_of),
    meaningCode: meaning,
    meaningText: (meaning && ISLAMIC_FUNDS_MEANINGS[meaning]) ?? null,
    isin: text(d.isin),
    isinSourceCode: isinSource,
    isinSourceText: (isinSource && ISIN_SOURCES[isinSource]) ?? null,
    isinReasonCode: isinReason,
    isinReasonText: (isinReason && ISIN_REASONS[isinReason]) ?? null,
    fundsAnswered: num(d.funds_answered),
    fundsHolding: num(d.funds_holding),
    unresolved: Array.isArray(d.unresolved_symbols) ? d.unresolved_symbols.filter((s) => text(s)) : [],
    funds: d.funds.map(fundRow),
  };
}
