import { useState } from 'react';
import { X } from 'lucide-react';
import SymbolAutocomplete from './SymbolAutocomplete';
import { TRANSACTION_TYPES as TYPE_LABELS } from './labels';
import { useCreateTransaction, useUpdateTransaction } from '../../hooks/useTransactions';

const INPUT_CLASS =
  'w-full bg-bg border border-border rounded-btn px-2.5 py-1.5 text-sm ' +
  'font-mono font-tabular text-text-primary placeholder:text-text-disabled ' +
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
  notes: '',
};

function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1 min-w-0">
      <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
        {label}
      </span>
      {children}
      {hint && <span className="text-xxs text-text-disabled">{hint}</span>}
    </label>
  );
}

/**
 * Traduit un 422 de pydantic en messages par champ.
 *
 * Le back nomme le champ fautif dans `loc` — `["body", "currency"]`, ou
 * `["body", 3, "currency"]` sur un tableau. C'est ce qui permet de souligner
 * la bonne case au lieu d'afficher un bandeau générique, et c'est la raison
 * pour laquelle la validation a été déplacée dans le modèle côté back.
 */
function fieldErrors(error) {
  const detail = error?.response?.data?.detail;
  if (!Array.isArray(detail)) return {};
  const out = {};
  for (const item of detail) {
    const field = item.loc?.[item.loc.length - 1];
    if (typeof field === 'string') out[field] = item.msg?.replace(/^Value error, /, '');
  }
  return out;
}

function globalError(error) {
  if (!error) return null;
  const detail = error.response?.data?.detail;
  // 503 du change indisponible : le back nomme l'échappatoire dans son message,
  // on la relaie telle quelle plutôt que d'en inventer une autre.
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return null; // déjà réparti par champ
  return 'La transaction n’a pas pu être enregistrée.';
}

/**
 * Saisie d'une transaction — le premier écran d'écriture du dépôt.
 *
 * Les champs affichés dépendent du TYPE, parce que le back les exige ainsi :
 * un achat sans quantité ni prix produirait une position de zéro action pour
 * un coût de zéro, et un versement n'a ni titre, ni quantité, ni prix. Montrer
 * des cases que le back refusera est le meilleur moyen de faire douter de la
 * validité de la saisie.
 */
export default function TransactionForm({ initial, onDone }) {
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...Object.fromEntries(
      Object.entries(initial ?? {}).map(([k, v]) => [k, v ?? ''])
    ),
  }));

  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const mutation = editing ? update : create;

  const errors = fieldErrors(mutation.error);
  const banner = globalError(mutation.error);

  const isDeposit = form.transaction_type === 'DEPOSIT';
  const isTrade = form.transaction_type === 'BUY' || form.transaction_type === 'SELL';

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  // Une case vide part en `null`, jamais en `0` ni en `""`. Le back distingue
  // les deux : `0` est une valeur, `null` une absence — et un `""` sur un champ
  // numérique sortirait en 422 pour une raison qui n'a rien à voir.
  const num = (value) => (value === '' || value === null ? null : Number(value));
  const str = (value) => (value === '' || value === null ? null : value);

  function submit(event) {
    event.preventDefault();
    const payload = {
      date: form.date,
      transaction_type: form.transaction_type,
      currency: form.currency,
      net_cash_flow: num(form.net_cash_flow),
      notes: str(form.notes),
      ...(isDeposit
        ? {}
        : {
            ticker: form.ticker,
            company: str(form.company),
            isin: str(form.isin),
            quantity: num(form.quantity),
            unit_price: num(form.unit_price),
            fees: num(form.fees) ?? 0,
          }),
    };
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
        <Field label="Sens">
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

        <Field label="Devise">
          <select className={INPUT_CLASS} value={form.currency} onChange={set('currency')}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        {!isDeposit && (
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
          <Field label="ISIN" hint={errors.isin ?? 'Facultatif, clé vérifiée'}>
            <input
              className={INPUT_CLASS}
              value={form.isin}
              onChange={set('isin')}
              placeholder="US7672041008"
            />
          </Field>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Field
          label={isDeposit ? 'Montant versé' : 'Flux net'}
          hint={errors.net_cash_flow ?? (isDeposit ? 'Strictement positif' : null)}
        >
          <input
            type="number"
            step="any"
            inputMode="decimal"
            className={INPUT_CLASS}
            value={form.net_cash_flow}
            onChange={set('net_cash_flow')}
          />
        </Field>
        {!isDeposit && (
          <Field label="Entreprise">
            <input className={INPUT_CLASS} value={form.company} onChange={set('company')} />
          </Field>
        )}
        <Field label="Notes">
          <input className={INPUT_CLASS} value={form.notes} onChange={set('notes')} />
        </Field>
      </div>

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
