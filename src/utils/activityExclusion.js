/**
 * LECTURE DU BLOC `activity_exclusion` de `/api/v1/screener/global` (F175,
 * back lot 3-3c) — logique PURE, zéro rendu.
 *
 * Le back lit la fiche de chaque ligne de la PAGE et retire celles dont
 * l'industrie est EN ENTIER une activité exclue par MSCI Islamic ou S&P
 * Shariah. Mesuré le 2026-12-29 sur la vraie route : `region=sa`, 25 lignes,
 * 9 retirées — huit banques dont Al Rajhi (1120.SR), Alinma (1150.SR) et
 * Albilad (1140.SR), et un assureur. Ces trois-là sont des banques islamiques,
 * que les deux méthodologies exemptent ; un libellé d'industrie ne le dit pas.
 *
 * D'où les règles de ce module :
 * 1. CHAQUE LIGNE RETIRÉE EST NOMMÉE, avec son industrie et l'activité qui l'a
 *    fait tomber. Rien n'est retiré en silence.
 * 2. UNE LIGNE GARDÉE N'EST PAS DITE CONFORME. Les gardées « en partie »
 *    (Airbus : défense parmi d'autres activités), sans industrie, au libellé
 *    inconnu ou à la fiche illisible sont listées à part.
 * 3. LA PAGE PEUT ÊTRE PLUS COURTE QUE DEMANDÉE, et le total reste celui de la
 *    source AVANT la vérification : la pagination compte les lignes de la
 *    source, pas les lignes affichées.
 * 4. Aucun nombre écrit ici : tout se lit dans le bloc servi. Bloc absent
 *    (case décochée, ou back d'avant 3-3c) : `null`, et l'écran n'en dit rien.
 */

import { formatNumber } from './format.js';
import {
  activityLabel,
  methodologyLabel,
  NOT_SERVED_SENTENCES,
  unreadableReasonLabel,
} from '../components/screener/activityExclusionLabels.js';

function count(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

function activitiesText(codes) {
  return list(codes).map(activityLabel).filter(Boolean).join(', ');
}

/** Le bloc servi, lu pour l'écran ; `null` sans bloc. */
export function activityExclusionView(payload) {
  const block = payload && payload.activity_exclusion;
  if (!block || typeof block !== 'object') return null;

  const checked = count(block.rows_checked);
  const removedCount = count(block.rows_removed);
  const served = list(payload.items).length;
  const source = block.source && typeof block.source === 'object' ? block.source : null;

  const removed = list(block.removed).map((row) => ({
    symbol: row.symbol,
    name: row.name ?? null,
    industry: row.label ?? null,
    activities: activitiesText(row.activities),
  }));
  const keptPart = list(block.kept_part).map((row) => ({
    symbol: row.symbol,
    industry: row.label ?? null,
    activities: activitiesText(row.activities),
  }));
  const keptWithoutIndustry = list(block.kept_without_industry).filter(
    (symbol) => typeof symbol === 'string'
  );
  const keptUnknownLabel = list(block.kept_label_not_in_vocabulary).map((row) => ({
    symbol: row.symbol,
    industryKey: row.industry_key ?? null,
  }));
  const keptUnreadable = list(block.kept_fiche_unreadable).map((row) => ({
    symbol: row.symbol,
    reason: unreadableReasonLabel(row.reason),
  }));

  const notServed = block.not_served && typeof block.not_served === 'object' ? block.not_served : {};
  // Une clé inconnue de `not_served` ne s'affiche pas : sa phrase est en
  // anglais, et une traduction devinée paraphraserait mal une réserve.
  const reservations = Object.keys(NOT_SERVED_SENTENCES)
    .filter((key) => key in notServed)
    .map((key) => NOT_SERVED_SENTENCES[key]);

  const sourceLine = source
    ? [source.title, source.version].filter(Boolean).join(', ')
    : null;

  return {
    methodology: block.methodology ?? null,
    methodologyLabel: methodologyLabel(block.methodology),
    sourceLine,
    checked,
    removedCount,
    served,
    removed,
    keptPart,
    keptWithoutIndustry,
    keptUnknownLabel,
    keptUnreadable,
    reservations,
    // La page est plus courte que les lignes lues : c'est le fonctionnement
    // de la case, et l'écran le dit au lieu de laisser croire à un manque.
    shorterThanRequested: removedCount !== null && removedCount > 0,
    allRemoved: checked !== null && checked > 0 && served === 0 && removedCount === checked,
    summary:
      checked === null || removedCount === null
        ? null
        : `${formatNumber(checked, 0)} ligne(s) de la source vérifiée(s) sur cette page : ${formatNumber(
            removedCount,
            0
          )} retirée(s), ${formatNumber(served, 0)} affichée(s).`,
  };
}

/**
 * LA PAGINATION AVEC LA CASE : les lignes de la SOURCE, pas les lignes
 * affichées. Sans bloc, `null` (la ligne habituelle s'applique).
 *
 * `offset` et `limit` restent ceux de la source : la page suivante commence
 * après les lignes LUES, retirées comprises. Compter les lignes affichées
 * ferait relire ou sauter des lignes.
 */
export function exclusionPaginationLine(payload) {
  const view = activityExclusionView(payload);
  if (!view || view.checked === null || view.checked === 0) return null;
  const offset = count(payload.offset);
  const total = count(payload.total);
  if (offset === null) return null;
  const from = offset + 1;
  const to = offset + view.checked;
  const range = `Lignes ${formatNumber(from, 0)} à ${formatNumber(to, 0)} de la source`;
  const of = total === null ? '' : ` sur ${formatNumber(total, 0)}`;
  return `${range}${of} (avant vérification) · ${formatNumber(view.served, 0)} affichée(s)`;
}
