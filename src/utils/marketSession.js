/**
 * Séance d'un cours et variation absente, pages Marchés (F28, back D59/D60).
 *
 * Le back sert `price_date` (date locale de la place) et, quand
 * `percent_change` est `null`, `change_unavailable_reason`. La date est
 * tranchée dans la chaîne servie, jamais convertie dans le fuseau du lecteur.
 */

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;

const CHANGE_REASONS = {
  official_quote_unavailable: 'cotation officielle non servie par la source',
  previous_close_unavailable: 'clôture précédente non servie par la source',
  // Back D145 : la veille de Yahoo, le pourcentage publié et la ligne
  // quotidienne précédente donnent trois valeurs différentes ; aucune n'est
  // choisie, la variation reste absente (`previous_close_contradicted`).
  previous_close_contradicted:
    'clôture précédente contredite : les sources donnent trois valeurs différentes, aucune n’est retenue',
  // Back D103 (samedi), D112 (dimanche avant 17 h à New York), D115 (vendredi
  // à partir de 17 h à New York) : le 06/12, 2 points du vendredi et 1 du
  // dimanche sur 8 écartés, que « datée d’un samedi » disait faux (F91).
  weekend_quote_discarded:
    'cotation publiée marché fermé (du vendredi 17 h au dimanche 17 h à New York), écartée : la veille n’est pas établie',
};

/** D'où vient le cours affiché à la place du point écarté (`replaced_by`, D103). */
const REPLACEMENTS = {
  last_hourly_bar_before_weekly_close:
    'le cours affiché est le dernier échange du vendredi, lu sur une barre d’une heure d’avant 17 h à New York',
  last_weekday_daily_bar:
    'le cours affiché vient de la dernière ligne quotidienne de semaine, faute de barre d’une heure du vendredi',
};

/** Sur quoi reposent performances, plage d'un an et courbe d'une paire (`closes_basis`, D105) ou d'une matière première (D118). */
const CLOSES_BASES = {
  last_hourly_bar_before_17h_new_york: {
    warning: false,
    text: 'clôtures d’usage du change, prises à 17 h à New York (dernière barre d’une heure d’avant cette heure)',
  },
  fx_daily_bar_near_open: {
    warning: true,
    text: 'barres d’une heure manquantes ; la ligne quotidienne de Yahoo utilisée à la place porte un cours proche de l’ouverture du jour, pas sa clôture',
  },
  // Back D118 : la série continue `…=F` change d'échéance sans raccord (gaz
  // naturel depuis janvier −0,9 % sur la série, −22,9 % sur son contrat, 06/12).
  listed_contract: {
    warning: false,
    text: 'clôtures du contrat à terme coté nommé sur chaque carte, pas de la série continue de Yahoo, qui change d’échéance sans raccord',
  },
  futures_contract_unavailable: {
    warning: true,
    // Back D148 : le même code sort quand le contrat ne se lit pas ET quand la
    // source en nomme un et en cote un autre (7 symboles sur 30, 11/12).
    text: 'la source ne dit pas de façon fiable quel contrat à terme elle cote ; sa série continue change d’échéance sans raccord, donc ni courbe, ni performance, ni plage d’un an',
  },
};

/**
 * Contre quoi la variation du jour est calculée (`change_basis`, back D120 et
 * D126). `previous_close` (la veille officielle) ne donne aucune phrase : au
 * 07/12 vers 04:50 UTC, 31 lignes sur 32 l'étaient, USD/CAD seule en
 * `yahoo_change_percent`.
 */
const CHANGE_BASES = {
  yahoo_change_percent:
    'la veille servie par Yahoo était le cours lui-même ; la variation est le pourcentage publié par Yahoo, et la clôture de la veille en est déduite',
  previous_daily_row:
    'la place attend le premier cours de sa séance ; variation de la dernière séance cotée, contre la clôture quotidienne qui la précède',
};

/**
 * Les variations servies d'un bloc dont la base n'est pas la veille
 * officielle, regroupées : `[{ text, labels }]`. Base absente ou variation
 * absente : rien (une variation absente a déjà sa raison) ; code inconnu : écrit tel quel.
 */
export function changeBasisGroups(items) {
  const byCode = new Map();
  for (const { label, entry } of items ?? []) {
    const code = entry?.change_basis;
    if (!code || code === 'previous_close' || !isNumber(entry.percent_change)) continue;
    if (!byCode.has(code)) byCode.set(code, []);
    if (!byCode.get(code).includes(label)) byCode.get(code).push(label);
  }
  return [...byCode].map(([code, labels]) => ({
    text: CHANGE_BASES[code] ?? `base de la variation : ${code}`,
    labels,
  }));
}

/**
 * « Contrat ZWH27.CBT, échéance le 12/03/2027 » (`futures_contract`, D118).
 * Contrat non établi : dit tel ; champ absent : `null` ; échéance absente : dite absente.
 */
export function futuresContractLine(entry) {
  const contract = entry?.futures_contract;
  if (!contract?.symbol) return entry?.closes_basis === 'futures_contract_unavailable' ? 'Contrat coté non établi' : null;
  const m = typeof contract.expires === 'string' ? ISO_DAY.exec(contract.expires) : null;
  return `Contrat ${contract.symbol}, ${m ? `échéance le ${m[3]}/${m[2]}/${m[1]}` : 'échéance non servie'}`;
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Les bases servies d'un bloc, regroupées : `[{ text, warning, labels, all }]`.
 * Base absente : rien ; code inconnu : écrit tel quel. `all` = tout le bloc.
 */
export function closesBasisGroups(items) {
  const list = items ?? [];
  const byCode = new Map();
  for (const { label, entry } of list) {
    const code = entry?.closes_basis;
    if (!code) continue;
    if (!byCode.has(code)) byCode.set(code, []);
    byCode.get(code).push(label);
  }
  return [...byCode].map(([code, labels]) => ({
    ...(CLOSES_BASES[code] ?? { warning: false, text: `base des clôtures : ${code}` }),
    labels,
    all: labels.length === list.length,
  }));
}

/**
 * Les devises dont les lignes s'arrêtent avant le cours affiché (`last_row`,
 * back D116), par date d'arrêt : `[{ day, labels, all }]`. Du lundi au jeudi, de
 * 17 h à New York à minuit à Londres (10 paires sur 10 le 07/12 à 22:24 UTC).
 * `is_price` vrai ou champ absent : rien ; date absente : `day` à `null`.
 */
export function stoppedRowGroups(items) {
  const list = items ?? [];
  const byDay = new Map();
  for (const { label, entry } of list) {
    if (entry?.last_row?.is_price !== false) continue;
    const m = ISO_DAY.exec(entry.last_row.date ?? '');
    const day = m ? `${m[3]}/${m[2]}` : null;
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(label);
  }
  return [...byDay].map(([day, labels]) => ({ day, labels, all: labels.length === list.length }));
}

/** « Séance du 27/11 » ; sans date lisible, une phrase, jamais un jour deviné. */
export function sessionLabel(priceDate) {
  const m = typeof priceDate === 'string' ? ISO_DAY.exec(priceDate) : null;
  return m ? `Séance du ${m[3]}/${m[2]}` : 'Séance non datée';
}

/** La même date seule, pour une colonne intitulée « Séance ». */
export function sessionDay(priceDate) {
  const m = typeof priceDate === 'string' ? ISO_DAY.exec(priceDate) : null;
  return m ? `${m[3]}/${m[2]}` : 'non datée';
}

/**
 * Pourquoi la variation manque ; `null` quand elle est servie. Un code inconnu
 * reste écrit tel quel, une raison absente est dite absente.
 */
export function changeReason(entry) {
  if (!entry || isNumber(entry.percent_change)) return null;
  const code = entry.change_unavailable_reason;
  if (!code) return 'aucun motif servi';
  return CHANGE_REASONS[code] ?? code;
}

/**
 * Les points écartés d'un bloc (`discarded_quote`), regroupés par jour et par
 * remplacement : `[{ day, replacement, points: [{ label, price }] }]`. Le cours
 * est celui servi ; un `replaced_by` absent ne donne aucune phrase.
 */
export function discardedQuotes(items) {
  const lots = new Map();
  for (const { label, entry } of items ?? []) {
    const d = entry?.discarded_quote;
    if (!d) continue;
    const day = sessionDay(d.price_date);
    const code = d.replaced_by;
    const replacement = code ? REPLACEMENTS[code] ?? `remplacement : ${code}` : null;
    const key = `${day}|${replacement}`;
    if (!lots.has(key)) lots.set(key, { day, replacement, points: [] });
    const { points } = lots.get(key);
    if (!points.some((p) => p.label === label)) points.push({ label, price: isNumber(d.price) ? d.price : null });
  }
  return [...lots.values()];
}

/**
 * Pourquoi « 5 j » et « 1 m » manquent (`performance_unavailable_reason`,
 * back D209) : à l'ouverture d'une place d'Asie-Pacifique, la ligne de la
 * veille manque pendant des heures, et faute de pouvoir la remettre le back
 * ne sert pas ces deux performances.
 */
const PERFORMANCE_REASONS = {
  previous_session_missing:
    'une séance récente manque à l’historique de la source et la clôture officielle ne permet pas de la remettre',
};

/**
 * Les lignes d'un bloc dont le back retire les performances 5 j et 1 m, par
 * raison : `[{ reason, labels }]`. Sans raison servie : rien (une
 * performance absente faute d'historique n'a pas de phrase ici) ; code
 * inconnu : écrit tel quel.
 */
export function missingPerformances(items) {
  const byReason = new Map();
  for (const { label, entry } of items ?? []) {
    const code = entry?.performance_unavailable_reason;
    if (!code) continue;
    const reason = PERFORMANCE_REASONS[code] ?? code;
    if (!byReason.has(reason)) byReason.set(reason, []);
    if (!byReason.get(reason).includes(label)) byReason.get(reason).push(label);
  }
  return [...byReason].map(([reason, labels]) => ({ reason, labels }));
}

/**
 * Les séances distinctes des lignes dont la variation est servie, dans
 * l'ordre du calendrier : un bandeau qui moyenne ou classe ces variations
 * doit dire qu'elles ne sont pas du même jour (le soir du 28/12, 10 indices
 * au 28/12, le FTSE 100 et l'ASX 200 au 24/12). Une date illisible donne
 * « non datée ».
 */
export function sessionDays(entries) {
  const days = new Map();
  for (const entry of entries ?? []) {
    if (!entry || !isNumber(entry.percent_change)) continue;
    const m = typeof entry.price_date === 'string' ? ISO_DAY.exec(entry.price_date) : null;
    const key = m ? m[0] : '~';
    if (!days.has(key)) days.set(key, sessionDay(entry.price_date));
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([, day]) => day);
}

/** « Séance du 28/12 » ou « Séances du 24/12 et du 28/12 : la dernière de chaque place ». */
export function sessionsSentence(days) {
  if (!days?.length) return null;
  if (days.length === 1) return days[0] === 'non datée' ? 'Séance non datée' : `Séance du ${days[0]}`;
  const named = days.map((d) => (d === 'non datée' ? 'séance non datée' : `du ${d}`));
  const list = `${named.slice(0, -1).join(', ')} et ${named.at(-1)}`;
  return `Séances ${list} : la dernière de chaque place, pas un même jour`;
}

/**
 * Les variations absentes d'un bloc, regroupées par raison.
 * `items` : `[{ label, entry }]` ; une entrée sans cours n'est pas comptée.
 */
export function missingChanges(items) {
  const byReason = new Map();
  for (const { label, entry } of items ?? []) {
    if (!entry || !isNumber(entry.price)) continue;
    const reason = changeReason(entry);
    if (!reason) continue;
    if (!byReason.has(reason)) byReason.set(reason, []);
    if (!byReason.get(reason).includes(label)) byReason.get(reason).push(label);
  }
  return [...byReason].map(([reason, labels]) => ({ reason, labels }));
}
