import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import SymbolAutocomplete from './SymbolAutocomplete';
import IsinTickerHint from './IsinTickerHint';
import { TRANSACTION_TYPES as TYPE_LABELS } from './labels';
import { useCreateTransaction, useUpdateTransaction } from '../../hooks/useTransactions';
import { useIsinTicker } from '../../hooks/useIsinTicker';
import { isinQuery, isinView, nextTicker } from '../../utils/isinTicker';
import {
  CASH_MOVEMENTS,
  clientErrors,
  fieldErrors,
  globalError,
  isCashMovement,
  suggestedNet,
  transactionPayload,
} from '../../utils/transactionForm';

const INPUT_CLASS =
  'w-full bg-bg border border-border rounded-btn px-2.5 py-1.5 text-sm ' +
  'font-mono font-tabular text-text-primary placeholder:text-text-tertiary ' +
  'hover:border-border-hover focus:outline-none focus:border-semantic-info ' +
  'transition-colors';

// Vocabulaire du back (`TRANSACTION_TYPES`), lu dans la table de libellés
// partagée avec la liste : deux copies finiraient par diverger le jour où un
// cinquième type arrive.
const TYPES = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));

const CURRENCIES = ['EUR', 'USD'];

const EMPTY = {
  date: new Date().toISOString().slice(0, 10),
  transaction_type: 'BUY',
  ticker: '',
  company: '',
  isin: '',
  quantity: '',
  unit_price: '',
  currency: 'EUR',
  fees: '',
  net_cash_flow: '',
  dividend_gross_amount: '',
  dividend_withholding_tax: '',
  notes: '',
};

function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
        {label}
      </span>
      {children}
      {hint && <span className="text-xxs text-text-tertiary">{hint}</span>}
    </label>
  );
}

/**
 * Saisie d'une transaction — le premier écran d'écriture du dépôt.
 *
 * Les champs affichés dépendent du TYPE, parce que le back les exige ainsi :
 * un achat sans quantité ni prix produirait une position de zéro action pour
 * un coût de zéro, et un versement n'a ni titre, ni quantité, ni prix. Montrer
 * des cases que le back refusera est le meilleur moyen de faire douter de la
 * validité de la saisie.
 *
 * **La réciproque est vraie aussi, et elle avait été manquée : cacher une
 * case que le back ACCEPTE prive d'un champ sans le dire.** L'ISIN vivait dans
 * le bloc réservé aux ordres, alors que le modèle du back ne le restreint à
 * aucun type et que `_resolved_fields` l'écrit tel quel. Un dividende saisi à
 * l'écran sortait donc à `isin: null`, sans recours autre que la case Notes.
 * Les seuls types qui n'en portent légitimement pas sont les MOUVEMENTS DE
 * TRÉSORERIE (`CASH_MOVEMENTS` : versement, retrait, jambes d'un change) : leur
 * ticker est la convention `CASH`, qui ne désigne aucun titre — et que le back
 * pose lui-même.
 *
 * L'édition ne perdait rien pour autant — l'état du formulaire est initialisé
 * depuis la ligne et le corps envoyé porte `isin` pour tout ce qui n'est pas
 * un versement, si bien qu'un dividende importé conservait le sien en
 * traversant l'écran. Ce qui manquait, c'était de le VOIR et de le corriger.
 */
export default function TransactionForm({ initial, onDone }) {
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...Object.fromEntries(
      Object.entries(initial ?? {}).map(([k, v]) => [k, v ?? ''])
    ),
  }));

  // Le champ a-t-il été saisi à la main ? Tant que non, il suit la formule.
  //
  // À l'édition, l'initialisation dépend de ce que la ligne PORTE : un montant
  // déjà enregistré vient du relevé et ne doit jamais être écrasé par un
  // calcul, tandis qu'une ligne à `null` — il y en a quatre en base, #16, #18,
  // #21 et #22 — doit justement recevoir la suggestion. C'est le chemin par
  // lequel ces quatre lignes se corrigent.
  const [netEdited, setNetEdited] = useState(
    () => editing && initial?.net_cash_flow !== null && initial?.net_cash_flow !== undefined
  );

  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const mutation = editing ? update : create;

  const errors = fieldErrors(mutation.error);
  const banner = globalError(mutation.error);

  // Le masquage suit les MOUVEMENTS DE TRÉSORERIE, pas le seul versement.
  // C'était `=== 'DEPOSIT'`, et c'était juste tant qu'il n'y avait qu'un type
  // de cash : un retrait aurait autrement affiché titre, ISIN et entreprise,
  // trois cases que le back ignore et dont deux (quantity, unit_price) le font
  // répondre 422. Le retrait est le MIROIR du versement — mêmes champs, mêmes
  // masquages, même garde de signe.
  const isCash = isCashMovement(form.transaction_type);
  const movement = CASH_MOVEMENTS[form.transaction_type] ?? null;
  const isTrade = form.transaction_type === 'BUY' || form.transaction_type === 'SELL';
  const isDividend = form.transaction_type === 'DIVIDEND';

  // Les refus que le front prononce lui-même. Deux régimes d'affichage, et la
  // distinction est délibérée :
  //
  // - le SIGNE se dit tout de suite. C'est la faute qu'un utilisateur commet en
  //   toute logique — il retire de l'argent, il tape « -18.83 » — et la lui
  //   dire pendant qu'elle est sous ses doigts vaut mieux qu'un 422 trois
  //   secondes plus tard.
  // - « obligatoire » attend la soumission. Le dire sur un formulaire encore
  //   vierge reprocherait à l'utilisateur de ne pas avoir fini de saisir.
  const [attempted, setAttempted] = useState(false);
  const clientIssues = clientErrors(form);
  const shown = attempted || form.net_cash_flow !== '' ? clientIssues : {};

  // Le préremplissage suit la quantité, le prix, les frais et le sens — et il
  // s'arrête net dès que l'utilisateur touche la case. Une suggestion qui
  // reviendrait par-dessus une valeur saisie effacerait le seul chiffre qui
  // vienne du relevé.
  //
  // Sur les types SANS ordre, la valeur auto est effacée plutôt que laissée en
  // place : sans ça, un −25 calculé pour un achat suivrait un basculement vers
  // « Dividende » et deviendrait un montant de dividende que personne n'a
  // saisi. Les deux types non-ordres gardent ainsi exactement le comportement
  // qu'ils avaient.
  useEffect(() => {
    if (netEdited) return;
    setForm((current) => {
      const trade =
        current.transaction_type === 'BUY' || current.transaction_type === 'SELL';
      const next = trade
        ? suggestedNet(
            current.transaction_type,
            current.quantity,
            current.unit_price,
            current.fees
          )
        : '';
      return next === current.net_cash_flow ? current : { ...current, net_cash_flow: next };
    });
  }, [netEdited, form.transaction_type, form.quantity, form.unit_price, form.fees]);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  // L'ISIN tapé remplit le titre quand il a déjà été saisi. `autoTicker` retient
  // ce que l'ISIN a posé : changer l'ISIN le retire, une frappe n'est jamais
  // écrasée. L'effet ne suit que la LECTURE, sans quoi vider la case à la main
  // la remplirait aussitôt.
  const isinCode = isCash ? null : isinQuery(form.isin);
  const isinTicker = useIsinTicker(isinCode);
  const isinData = isinCode ? isinTicker.data : undefined;
  const autoTicker = useRef(null);
  useEffect(() => {
    const next = nextTicker(form.ticker, autoTicker.current, isinView(isinData));
    autoTicker.current = next.auto;
    if (next.ticker !== form.ticker) setForm((c) => ({ ...c, ticker: next.ticker }));
  }, [isinCode, isinData]);

  const pickFromIsin = ({ symbol, name }) => {
    autoTicker.current = symbol;
    setForm((c) => ({ ...c, ticker: symbol, company: c.company || (name ?? '') }));
  };

  // La construction du corps vit dans `transactionPayload` — sortie d'ici pour
  // la même raison que la suggestion de net : la faute qu'on ne voit pas en
  // ouvrant la page est un champ d'ordre qui FUITE sur un mouvement de
  // trésorerie. `scripts/check-transaction-form.mjs` l'exige désormais, et
  // exige aussi que le corps d'un retrait ait la même forme que celui d'un
  // versement.
  function submit(event) {
    event.preventDefault();
    setAttempted(true);
    // Un refus client ARRÊTE l'envoi. Laisser partir un montant négatif pour
    // récupérer le 422 aurait été plus simple, et aurait appris la convention
    // par un échec au lieu d'une phrase.
    if (Object.keys(clientIssues).length > 0) return;
    const payload = transactionPayload(form);
    mutation.mutate(editing ? { id: initial.id, ...payload } : payload, {
      onSuccess: () => onDone?.(),
    });
  }

  return (
    <form
      onSubmit={submit}
      className="bg-bg-card border border-border rounded-card p-4 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text-primary">
          {editing ? `Modifier la transaction #${initial.id}` : 'Nouvelle transaction'}
        </h3>
        <button
          type="button"
          onClick={onDone}
          className="text-text-tertiary hover:text-text-primary transition-colors"
          aria-label="Fermer"
        >
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Field label="Sens" hint={movement?.hint}>
          <select
            className={INPUT_CLASS}
            value={form.transaction_type}
            onChange={set('transaction_type')}
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Date">
          <input type="date" className={INPUT_CLASS} value={form.date} onChange={set('date')} />
        </Field>

        <Field label="Devise" hint={shown.currency ?? errors.currency}>
          <select className={INPUT_CLASS} value={form.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        {!isCash && (
          <Field label="Titre" hint={errors.ticker}>
            <SymbolAutocomplete
              value={form.ticker}
              onChange={(v) => setForm((c) => ({ ...c, ticker: v }))}
              onPick={(item) =>
                setForm((c) => ({
                  ...c,
                  ticker: item.symbol,
                  company: item.name ?? c.company,
                }))
              }
            />
          </Field>
        )}
      </div>

      {isTrade && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Field label="Quantité" hint={errors.quantity ?? 'Fractions acceptées'}>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              className={INPUT_CLASS}
              value={form.quantity}
              onChange={set('quantity')}
            />
          </Field>
          <Field label="Prix unitaire" hint={errors.unit_price}>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              className={INPUT_CLASS}
              value={form.unit_price}
              onChange={set('unit_price')}
            />
          </Field>
          <Field label="Frais" hint={errors.fees}>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              className={INPUT_CLASS}
              value={form.fees}
              onChange={set('fees')}
            />
          </Field>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Field
          label={isTrade ? 'Montant net (relevé)' : (movement?.amountLabel ?? 'Flux net')}
          hint={
            // Le refus client passe DEVANT celui du back : il décrit ce qui est
            // dans la case maintenant, là où l'erreur du back décrit le dernier
            // envoi. Après une correction, un message périmé est pire que pas
            // de message.
            shown.net_cash_flow ??
            errors.net_cash_flow ??
            (isTrade
              ? netEdited
                ? 'Saisi à la main'
                : 'Calcul indicatif — remplacer par le net du relevé'
              : isCash
                ? 'Strictement positif — le sens est porté par le type'
                : null)
          }
        >
          {/* La devise est collée au nombre sur un ORDRE seulement : c'est là
              que le chiffre est une suggestion calculée depuis trois autres
              cases, et son unité ne doit pas se déduire. Versement et
              dividende gardent leur case telle qu'elle était. */}
          <div className="relative">
            <input
              type="number"
              step="any"
              inputMode="decimal"
              className={isTrade ? `${INPUT_CLASS} pr-11` : INPUT_CLASS}
              value={form.net_cash_flow}
              onChange={(event) => {
                setNetEdited(true);
                setForm((current) => ({ ...current, net_cash_flow: event.target.value }));
              }}
            />
            {isTrade && (
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xxs font-mono text-text-tertiary pointer-events-none">
                {form.currency}
              </span>
            )}
          </div>
        </Field>
        {/* L'ISIN vit avec l'ENTREPRISE, pas avec la quantité : ce sont les
            deux champs qui disent QUEL TITRE, là où quantité, prix et frais
            disent ce que l'ordre a fait. Il était dans le bloc des ordres,
            donc invisible sur un dividende — mesuré en base, les deux
            dividendes de l'import (#11 RIO, #15 AIXA) portent leur ISIN
            quand les deux saisis à l'écran (#19 VOXR, #20 EOG) sortent à
            `null`. Le back, lui, n'a jamais restreint le champ par type. */}
        {!isCash && (
          <Field label="ISIN" hint={errors.isin ?? 'Facultatif, clé vérifiée'}>
            <input
              className={INPUT_CLASS}
              value={form.isin}
              onChange={set('isin')}
              placeholder="US7672041008"
            />
          </Field>
        )}
        {!isCash && (
          <Field label="Entreprise">
            <input className={INPUT_CLASS} value={form.company} onChange={set('company')} />
          </Field>
        )}
        <Field label="Notes">
          <input className={INPUT_CLASS} value={form.notes} onChange={set('notes')} />
        </Field>
      </div>

      {/* Brut et retenue (F177, back 22-3b) : lus sur le relevé, en devise
          native, facultatifs mais ensemble. Une case vide part en `null`, jamais
          en 0 : une retenue de 0 est une mesure (RIO, ADR britannique), une case
          vide dit seulement « pas encore saisi ». Aucun calcul entre eux et le
          reçu : la base ne l'impose pas (EOG tronque le centime, RIO paie des
          frais de dépositaire), l'écran ne le fait pas non plus. */}
      {isDividend && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Field
            label={`Dividende brut (${form.currency})`}
            hint={errors.dividend_gross_amount ?? 'Facultatif, lu sur le relevé'}
          >
            <input
              type="number"
              step="any"
              min="0"
              inputMode="decimal"
              placeholder="—"
              className={INPUT_CLASS}
              value={form.dividend_gross_amount}
              onChange={set('dividend_gross_amount')}
            />
          </Field>
          <Field
            label={`Retenue à la source (${form.currency})`}
            hint={errors.dividend_withholding_tax ?? 'À saisir avec le brut, 0 si aucune'}
          >
            <input
              type="number"
              step="any"
              min="0"
              inputMode="decimal"
              placeholder="—"
              className={INPUT_CLASS}
              value={form.dividend_withholding_tax}
              onChange={set('dividend_withholding_tax')}
            />
          </Field>
        </div>
      )}

      {isinCode && (
        <div aria-live="polite">
          <IsinTickerHint
            query={isinTicker}
            view={isinView(isinData)}
            ticker={form.ticker}
            editing={editing}
            onPick={pickFromIsin}
          />
        </div>
      )}

      {banner && (
        <p className="text-xs text-semantic-negative leading-relaxed">{banner}</p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="h-9 px-4 rounded-btn bg-bg-hover border border-border text-sm text-text-primary hover:border-border-hover disabled:opacity-50 transition-colors"
        >
          {mutation.isPending ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Ajouter'}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="h-9 px-4 rounded-btn text-sm text-text-secondary hover:text-text-primary transition-colors"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}
