/**
 * Marchés › Secteurs hors États-Unis (P30 étape 1).
 *
 * Lit `GET /api/v1/markets/sector-performance?market=world|europe` : la même
 * forme de ligne que la vue US (mêmes horizons, même règle de séance close, sur
 * le calendrier de la place du fonds), plus le marché, la classification, la
 * place, les secteurs ABSENTS avec leur raison et, par ligne, le fonds lu.
 *
 * Rien n'est recalculé : ce module reprend `sectorPerformanceView` (la vue US,
 * inchangée) et y ajoute ce que la réponse sert en plus. Une classification ou
 * une raison inconnue garde son code ; un champ absent reste `null`.
 */

import { dayDisplay, sectorPerformanceView } from './marketsSectorPerformance.js';
import {
  CLASSIFICATION_NOTES,
  DISTRIBUTION_LABELS,
  MARKET_RESPONSE_REASON_LABELS,
} from '../components/markets/sectorPerformance/sectorMarketLabels.js';

const str = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

/** Le fonds d'une ligne, tel que servi. */
export function etfView(etf) {
  if (!etf || typeof etf !== 'object') return null;
  return {
    symbol: str(etf.symbol),
    name: str(etf.name),
    currency: str(etf.currency),
    indexTracked: str(etf.index_tracked),
    distribution: str(etf.distribution),
    distributionLabel: DISTRIBUTION_LABELS[etf.distribution] ?? str(etf.distribution),
    inceptionDate: dayDisplay(etf.inception_date ?? null),
    historyStart: dayDisplay(etf.history_start_served ?? null),
    venueMic: str(etf.venue_mic),
  };
}

/** Un secteur absent : son libellé et sa raison servis, jamais une case vide. */
export function absentView(a) {
  return {
    key: str(a?.sector_key),
    label: str(a?.label) ?? str(a?.sector_key) ?? '—',
    reason: str(a?.reason),
  };
}

/** La vue d'un marché hors États-Unis, pour un horizon. Mêmes états que la vue US. */
export function marketSectorView(body, state = {}, horizon = 'day') {
  const base = sectorPerformanceView(body, state, horizon);
  if (base.state === 'none') {
    // Le libellé US compte « onze » fonds : hors US, la phrase est la nôtre.
    return { ...base, reasonLabel: MARKET_RESPONSE_REASON_LABELS[base.reason] ?? base.reasonLabel };
  }
  if (base.state !== 'ready') return base;
  const data = body.data;
  const pickRoot = (key) => data[key] ?? body[key] ?? null;
  const classification = str(pickRoot('classification'));
  const rows = data.sectors;
  return {
    ...base,
    market: str(pickRoot('market')),
    marketLabel: str(pickRoot('market_label')),
    classification,
    // La phrase servie d'abord ; la table du front seulement si le back n'en sert pas.
    classificationNote: str(pickRoot('classification_note')) ?? CLASSIFICATION_NOTES[classification] ?? null,
    currencyNote: str(data.currency_note),
    calendarMic: str(pickRoot('calendar_mic')),
    absent: Array.isArray(pickRoot('absent')) ? pickRoot('absent').map(absentView) : [],
    tiles: base.tiles.map((t, i) => {
      const row = rows[i];
      return {
        ...t,
        // Le libellé du secteur, tel que servi (la table ICB → libellé est au back).
        gicsSector: str(row?.sector_label) ?? t.gicsSector,
        sectorKey: str(row?.sector_key),
        icbCode: str(row?.icb_code),
        // Une ligne qui suit un ancien découpage STOXX le dit (`classification_note` de ligne).
        rowClassificationNote: str(row?.classification_note),
        etf: etfView(row?.etf),
      };
    }),
  };
}
