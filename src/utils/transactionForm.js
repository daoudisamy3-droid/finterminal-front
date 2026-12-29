/**
 * Logique pure de l'écran de saisie — la suggestion de net, et la lecture des
 * refus du back.
 *
 * Sort du composant pour la même raison que `portfolioSeries.js` : ce sont les
 * trois endroits de cet écran où une erreur ne se voit pas à l'œil. Un `||` à
 * la place d'un `??` sur des frais à zéro, un message d'erreur rattaché au
 * mauvais champ, un refus qui n'apparaît nulle part — rien de tout cela ne se
 * distingue d'un écran qui marche. `scripts/check-transaction-form.mjs` les
 * exécute sur les lignes réelles du portefeuille et sur des corps 422 relevés
 * contre le back.
 */

/**
 * Net SUGGÉRÉ d'un ordre — le SEUL calcul autorisé dans le formulaire.
 *
 * `-(quantité × prix + frais)` à l'achat, `(quantité × prix − frais)` à la
 * vente. Ce n'est PAS le net : le vrai vient du relevé Revolut, où s'ajoutent
 * spread de conversion, arrondi de place et frais de règlement. C'est une
 * SUGGESTION ÉDITABLE, et l'écran ne la présente jamais autrement — le champ
 * reste modifiable et son libellé dit d'où doit venir le chiffre définitif.
 *
 * La formule est celle du back (`expected_net_cash_flow`, back PR #75), qui
 * est aussi celle dont le XIRR se sert pour reconstruire les montants des
 * quatre lignes réelles où la colonne est restée nulle (#16, #18, #21, #22).
 * Les trois doivent rester d'accord : une quatrième variante ici ferait
 * diverger la suggestion du montant que le refus du back nomme.
 *
 * Rend `''` — jamais `0` — quand la quantité ou le prix manque : un zéro
 * serait un montant, l'absence de suggestion n'en est pas un. Des frais vides
 * valent en revanche bien 0, et c'est le cas de sept des lignes réelles.
 */
export function suggestedNet(type, quantity, unitPrice, fees) {
  if (quantity === '' || quantity === null || quantity === undefined) return '';
  if (unitPrice === '' || unitPrice === null || unitPrice === undefined) return '';
  const q = Number(quantity);
  const p = Number(unitPrice);
  const f = fees === '' || fees === null || fees === undefined ? 0 : Number(fees);
  if (!Number.isFinite(q) || !Number.isFinite(p) || !Number.isFinite(f)) return '';
  const gross = q * p;
  const net = type === 'BUY' ? -(gross + f) : gross - f;
  // Deux décimales : EUR et USD sont les deux seules devises acceptées, et un
  // -74.98000000000001 dans une case de saisie fait douter du chiffre.
  return String(Math.round(net * 100) / 100);
}

// Dit sous la case « Sens » quand le type est une jambe de change.
const CHANGE_HINT = 'Une ligne par devise. Un change n’est pas compté comme versement.';

/**
 * Les mouvements de TRÉSORERIE, et le vocabulaire de chacun : versement,
 * retrait, et les deux jambes d'un change (F33, back `#656`).
 *
 * Le back leur impose exactement le même contrat (`CASH_MOVEMENTS` dans
 * `app/routes/portfolio.py`) : `net_cash_flow` **strictement positif**, ni
 * `quantity` ni `unit_price`, `ticker` facultatif — il pose `CASH` lui-même.
 * **C'est le TYPE qui porte le sens, jamais le signe du montant** : 18,83 €
 * retirés s'écrivent `+18.83`, et `WITHDRAWAL` dit qu'ils sortent.
 *
 * Le participe est la seule chose qui les distingue à l'écran, et il sert
 * autant au libellé de la case qu'au message de refus. Le porter ici plutôt
 * que dans le composant est ce qui rend les deux vérifiables : un message
 * rattaché au mauvais champ ne se voit pas en ouvrant la page.
 */
export const CASH_MOVEMENTS = {
  DEPOSIT: { participle: 'versé', amountLabel: 'Montant versé' },
  WITHDRAWAL: { participle: 'retiré', amountLabel: 'Montant retiré' },
  FX_CONVERSION_OUT: { participle: 'sorti', amountLabel: 'Montant sorti', hint: CHANGE_HINT },
  FX_CONVERSION_IN: { participle: 'entré', amountLabel: 'Montant entré', hint: CHANGE_HINT },
};

/** Le type est-il un mouvement de trésorerie plutôt qu'un ordre ? */
export function isCashMovement(type) {
  return Object.prototype.hasOwnProperty.call(CASH_MOVEMENTS, type);
}

// Une case vide part en `null`, jamais en `0` ni en `""`. Le back distingue les
// deux : `0` est une valeur, `null` une absence — et un `""` sur un champ
// numérique sortirait en 422 pour une raison qui n'a rien à voir.
const num = (value) =>
  value === '' || value === null || value === undefined ? null : Number(value);
const str = (value) =>
  value === '' || value === null || value === undefined ? null : value;

/**
 * Le corps envoyé au back, depuis l'état du formulaire.
 *
 * Sorti du composant pour qu'il soit vérifiable : la faute qu'on ne voit pas en
 * ouvrant la page est un champ d'ordre qui FUITE sur un mouvement de
 * trésorerie. `quantity` ou `unit_price` sur un retrait, c'est un 422 ; un
 * `ticker: ""` là où le back attend l'absence de la clé pour poser `CASH`, ce
 * serait un ticker vide enregistré.
 *
 * Les cinq clés communes partent toujours. Les six clés d'ordre ne partent que
 * sur un ordre — et le retrait a donc **exactement la même forme de corps que
 * le versement**, ce qui est la définition opérationnelle du miroir.
 */
export function transactionPayload(form) {
  const base = {
    date: form.date,
    transaction_type: form.transaction_type,
    currency: form.currency,
    net_cash_flow: num(form.net_cash_flow),
    notes: str(form.notes),
  };
  if (isCashMovement(form.transaction_type)) return base;
  const order = {
    ...base,
    ticker: form.ticker,
    company: str(form.company),
    isin: str(form.isin),
    quantity: num(form.quantity),
    unit_price: num(form.unit_price),
    fees: num(form.fees) ?? 0,
  };
  if (form.transaction_type !== 'DIVIDEND') return order;
  // Brut et retenue (F177, back 22-3b) partent TOUJOURS sur un dividende, vides
  // compris : le `PUT` du back CONSERVE les deux valeurs quand la clé manque au
  // corps, et ne les vide que sur un `null` envoyé. Ne pas les envoyer rendrait
  // une case vidée à l'écran sans effet en base. Aucun autre type ne les porte
  // (la base les y refuse).
  return {
    ...order,
    dividend_gross_amount: num(form.dividend_gross_amount),
    dividend_withholding_tax: num(form.dividend_withholding_tax),
  };
}

/**
 * Les règles de la base sur le brut et la retenue (back 22-3a), dites en
 * français. Le back les nomme par leur contrainte (« Refusée par la base :
 * règle ck_transactions_retenue_sous_brut. Rien n'a été écrit. ») : un nom de
 * contrainte n'est pas une phrase. Une règle absente de cette table garde le
 * message servi tel quel — il reste lisible, et ne disparaît jamais.
 */
export const BASE_RULES = {
  ck_transactions_brut_positif: 'le dividende brut ne peut pas être négatif',
  ck_transactions_retenue_positive: 'la retenue à la source ne peut pas être négative',
  ck_transactions_brut_et_retenue_ensemble:
    'le brut et la retenue à la source se saisissent ensemble (les deux, ou aucun)',
  ck_transactions_brut_reserve_au_dividende:
    'le brut et la retenue à la source ne se saisissent que sur un dividende',
  ck_transactions_retenue_sous_brut: 'la retenue à la source ne peut pas dépasser le brut',
  ck_transactions_net_sous_brut: 'le montant reçu ne peut pas dépasser le brut',
};

/** Le refus de la base traduit, ou `null` si ce n'en est pas un connu. */
export function baseRuleRefusal(detail) {
  if (typeof detail !== 'string') return null;
  const name = detail.match(/\bck_transactions_[a-z_]+\b/)?.[0];
  const sentence = name ? BASE_RULES[name] : undefined;
  return sentence ? `Refusée par la base : ${sentence}. Rien n’a été écrit.` : null;
}

/**
 * Les refus que le front peut prononcer SANS demander au back.
 *
 * Il n'y en avait aucun : tout partait, et le 422 revenait. Pour la plupart des
 * gardes c'est le bon choix — le back est la seule autorité, et dupliquer ses
 * onze contrôles ici les ferait diverger au premier changement.
 *
 * **La règle de signe est l'exception, et pour une raison d'usage, pas de
 * performance.** Un utilisateur qui retire de l'argent tape « -18.83 » : le
 * signe est ce qu'il croit devoir saisir. Lui renvoyer un 422 après
 * l'aller-retour lui apprend la convention par un refus ; la lui dire dans la
 * case, au moment où il tape, la lui apprend par une phrase. Le message est
 * donc le même que celui du back, à la personne près.
 *
 * **La garde ne vise QUE les mouvements de trésorerie.** La poser sur les
 * ordres rendrait la transaction #22 insaisissable — une vente réelle à net
 * négatif, 3 centimes de brut contre 1,15 $ de frais. C'est le même
 * raisonnement que côté back, où aucune contrainte de signe n'existe sur les
 * ventes.
 */
export function clientErrors(form) {
  const movement = CASH_MOVEMENTS[form?.transaction_type];
  if (!movement) return {};

  const out = {};
  if (!form.currency) out.currency = 'la devise est obligatoire';

  const raw = form.net_cash_flow;
  if (raw === '' || raw === null || raw === undefined) {
    out.net_cash_flow = `le montant ${movement.participle} est obligatoire`;
    return out;
  }

  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount <= 0) {
    // Le zéro est dedans, et volontairement : un mouvement de zéro ne déplace
    // rien, c'est une ligne sans effet qu'on ira chercher longtemps. Le back
    // refuse le `<= 0` exactement pareil.
    out.net_cash_flow =
      `le sens est porté par le type, saisir le montant ${movement.participle} en positif`;
  }
  return out;
}

// Champs du corps que le back peut nommer dans un message d'erreur. Sert à
// rattacher à sa case un refus que pydantic situe sur le CORPS ENTIER.
export const BODY_FIELDS = [
  'net_cash_flow',
  'dividend_gross_amount',
  'dividend_withholding_tax',
  'dividend_amount',
  'unit_price',
  'transaction_type',
  'quantity',
  'currency',
  'ticker',
  'fees',
  'isin',
  'date',
];

/** Message pydantic débarrassé de son préfixe technique, sinon intact. */
function cleanMessage(item) {
  return String(item?.msg ?? '').replace(/^Value error, /, '');
}

function namedFields(message) {
  return BODY_FIELDS.filter((field) => message.includes(field));
}

/**
 * Traduit un 422 de pydantic en messages par champ.
 *
 * Le back nomme le champ fautif dans `loc` — `["body", "currency"]`, ou
 * `["body", 3, "currency"]` sur un tableau. C'est ce qui permet de souligner
 * la bonne case au lieu d'afficher un bandeau générique, et c'est la raison
 * pour laquelle la validation a été déplacée dans le modèle côté back.
 *
 * **Sauf que les gardes de cohérence ne passent pas par `loc`.** Celles qui
 * vivent dans le `model_validator` du back — « BUY exige quantity et
 * unit_price », « DEPOSIT exige net_cash_flow », et toute la 12e garde de la
 * PR #75 — portent sur le corps ENTIER : `loc: ["body"]`, mesuré contre le
 * back. Elles atterrissaient donc sous la clé `body`, que rien ne rend,
 * pendant que `globalError` renvoyait `null` dès que `detail` était un
 * tableau. **Le refus était invisible** : la saisie restait à l'écran, aucun
 * message nulle part, et rien ne distinguait ça d'un bouton sans effet.
 *
 * Le rattachement se fait alors par le NOM DU CHAMP CITÉ dans le message, qui
 * est la seule information disponible. Ce qui ne se rattache à rien remonte
 * dans le bandeau (`globalError`) : un message peut manquer sa case, il ne
 * doit jamais disparaître.
 */
export function fieldErrors(error) {
  const detail = error?.response?.data?.detail;
  if (!Array.isArray(detail)) return {};
  const out = {};
  for (const item of detail) {
    const located = item.loc?.[item.loc.length - 1];
    if (typeof located === 'string' && located !== 'body') {
      out[located] = cleanMessage(item);
      continue;
    }
    const message = cleanMessage(item);
    for (const field of namedFields(message)) out[field] = message;
  }
  return out;
}

/**
 * Le message qui n'a pas trouvé de case, et celui qui n'en vise aucune.
 *
 * Rien ne doit pouvoir être avalé en silence : un refus dont aucun champ n'est
 * nommé s'affiche en bandeau plutôt que nulle part.
 */
export function globalError(error) {
  if (!error) return null;
  const detail = error.response?.data?.detail;
  // 503 du change indisponible : le back nomme l'échappatoire dans son message,
  // on la relaie telle quelle plutôt que d'en inventer une autre.
  if (typeof detail === 'string') return baseRuleRefusal(detail) ?? detail;
  if (Array.isArray(detail)) {
    const orphans = detail
      .filter((item) => {
        const located = item.loc?.[item.loc.length - 1];
        if (typeof located === 'string' && located !== 'body') return false;
        return namedFields(cleanMessage(item)).length === 0;
      })
      .map(cleanMessage)
      .filter(Boolean);
    return orphans.length ? orphans.join(' ') : null;
  }
  return 'La transaction n’a pas pu être enregistrée.';
}
