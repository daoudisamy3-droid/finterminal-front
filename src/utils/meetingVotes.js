/**
 * Résultats de vote en assemblée (R43-2), lus sur le bloc `meeting_votes` que
 * le back #530 ajoute à `/governance` : le dernier 8-K, rubrique 5.07.
 *
 * Aucune requête de plus : le bloc est dans `data`, à côté de la circulaire.
 * Rien n'est recalculé, additionné, trié ni jugé ici.
 *
 * Règles (Phase 0 du back, `docs/phase0/votes-assemblee.md`, et R43-1) :
 *  - chaque voix est TELLE QUE PUBLIÉE : `null` = colonne absente du tableau,
 *    `0` publié reste `0` (KEX : non-votes de courtiers à 0 sur l'auditeur) ;
 *  - un pourcentage n'existe que s'il est publié (`pct_published`, EOG) ;
 *    sinon aucun n'est calculé ;
 *  - `tables_only: true` : une résolution dont les voix sont écrites en
 *    phrases n'est pas servie (RS en écrit trois sur quatre) — la liste n'est
 *    donc pas forcément entière, et l'écran le dit ;
 *  - aucune issue (« adoptée », « rejetée ») n'est servie ni déduite.
 */

export const VOTE_COLUMNS = ['for', 'against', 'withheld', 'abstain', 'broker_non_votes', 'pct_published'];
export const FREQUENCY_COLUMNS = ['one_year', 'two_years', 'three_years', 'abstain', 'broker_non_votes'];

export const KNOWN_REASONS = new Set([
  'no_8k_filed',
  'no_item_507_8k_filed',
  'no_item_507_8k_in_recent_index',
  'no_primary_document_in_index',
  'no_vote_table_in_document',
  'source_unavailable',
  'document_unreadable',
]);

function num(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function text(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/**
 * `data` = le `data` de l'enveloppe `/governance`.
 *
 * `served: false` quand le corps vient d'un back d'avant #530 (ni le bloc ni
 * sa raison) : rien n'est rendu, plutôt que d'annoncer une absence de votes
 * qui serait une affirmation sur la société, pas sur le serveur.
 */
export function meetingVotesView(data) {
  if (!data || typeof data !== 'object') return { served: false };
  const has = (k) => Object.prototype.hasOwnProperty.call(data, k);
  if (!has('meeting_votes') && !has('meeting_votes_unavailable_reason')) {
    return { served: false };
  }

  const block = data.meeting_votes && typeof data.meeting_votes === 'object' ? data.meeting_votes : null;
  const reason = text(data.meeting_votes_unavailable_reason);

  const results = Array.isArray(block?.results)
    ? block.results.map((r, i) => {
        const row = {
          key: `${i}-${r?.label ?? 'sans-libelle'}`,
          label: text(r?.label),
          labelSource: text(r?.label_source),
          group: text(r?.group),
        };
        for (const c of VOTE_COLUMNS) row[c] = num(r?.[c]);
        return row;
      })
    : [];

  const frequency = Array.isArray(block?.frequency)
    ? block.frequency.map((r, i) => {
        const row = { key: `${i}-${r?.label ?? 'sans-libelle'}`, label: text(r?.label) };
        for (const c of FREQUENCY_COLUMNS) row[c] = num(r?.[c]);
        return row;
      })
    : [];

  return {
    served: true,
    reason,
    reasonKnown: reason !== null && KNOWN_REASONS.has(reason),
    // Le dépôt peut être nommé même sans résultats (`no_vote_table_in_document`).
    filing: block
      ? {
          form: text(block.form),
          filingDate: text(block.filing_date),
          accessionNumber: text(block.accession_number),
          edgarUrl: text(block.edgar_url),
          documentUrl: text(block.document_url),
        }
      : null,
    // Tri-état : seul `true` fait dire « lu en tableaux seulement ».
    tablesOnly: block?.tables_only === true ? true : block?.tables_only === false ? false : null,
    // Total SERVI : jamais recompté sur la liste (le back la borne à 25).
    resultsTotal: block ? num(block.results_total) : null,
    results,
    frequency,
    rowsNotRead: block ? num(block.rows_not_read) : null,
    // Tableaux entiers refusés (D214) : la liste servie est alors incomplète.
    tablesNotRead: block ? num(block.tables_not_read) : null,
    note: block ? text(block.note) : null,
    // Colonnes montrées : celles qu'au moins une ligne publie. Une colonne
    // absente de tous les tableaux (« refus » chez EOG) n'est pas une colonne
    // de tirets ; dans une colonne montrée, `null` reste « — ».
    columns: VOTE_COLUMNS.filter((c) => results.some((r) => r[c] !== null)),
    frequencyColumns: FREQUENCY_COLUMNS.filter((c) => frequency.some((r) => r[c] !== null)),
  };
}

/**
 * Les lignes dans l'ordre SERVI, avec un en-tête de groupe à chaque changement
 * de `group` (liste d'un scrutin disputé, PSX 2025). Rien n'est trié.
 *
 * Le back remet `group` à `null` au tableau suivant (l'auditeur, PSX 2025) :
 * une ligne sans liste APRÈS une liste reçoit son propre en-tête (`group:
 * null`), sinon elle se lirait sous la dernière liste.
 */
export function withGroupHeaders(results) {
  const out = [];
  let current = null;
  for (const r of results) {
    if (r.group !== current) {
      out.push({ kind: 'group', key: `groupe-${out.length}-${r.group ?? 'hors-liste'}`, group: r.group });
    }
    current = r.group;
    out.push({ kind: 'row', ...r });
  }
  return out;
}
