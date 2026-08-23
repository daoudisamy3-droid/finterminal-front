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

// Champs du corps que le back peut nommer dans un message d'erreur. Sert à
// rattacher à sa case un refus que pydantic situe sur le CORPS ENTIER.
export const BODY_FIELDS = [
  'net_cash_flow',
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
  if (typeof detail === 'string') return detail;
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
