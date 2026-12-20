import { useMemo, useState } from 'react';
import { DataUnavailable, LoadingSkeleton, SectionHeader } from '../ui';
import { useOrderTicket } from '../../hooks/useOrderTicket';
import { buildOrderTicketParams, countText, orderTicketView } from '../../utils/orderTicket';
import { DECLARABLE_CURRENCIES, EXCHANGE_LABELS } from './orderTicketLabels';

/**
 * Sous-onglet « Portefeuille › Fiche d'ordre » — `GET /portfolio/order-ticket`.
 *
 * DES CALCULS, SANS VERDICT NI CONSIGNE. La fiche dit ce que le compte a payé
 * par ordre, à partir de quel montant ce frais passe sous la limite de 1 %, ce
 * que le barème publié chiffre à côté, la séance de la place et l'écart
 * acheteur-vendeur ESTIMÉ. Elle ne dit pas s'il faut passer l'ordre.
 *
 * La saisie ne part qu'au clic : la clé de requête porte les paramètres
 * SOUMIS. Toute la lecture du payload vit dans `utils/orderTicket.js`,
 * vérifiée par `npm run check:order-ticket`.
 */
export default function OrderTicketSection({ active = true }) {
  const [form, setForm] = useState({
    amount: '',
    exchange: '',
    symbol: '',
    accountCurrency: '',
    orderCurrency: '',
    sessionDate: '',
  });
  const [submitted, setSubmitted] = useState({});
  const [formErrors, setFormErrors] = useState([]);
  const query = useOrderTicket(submitted, { enabled: active });
  const view = useMemo(() => (query.data ? orderTicketView(query.data) : null), [query.data]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    const { params, errors } = buildOrderTicketParams(form);
    setFormErrors(errors);
    if (errors.length === 0) setSubmitted(params);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-text-primary">Fiche d’ordre</h1>
        <p className="text-xs text-text-secondary mt-1">
          Ce que coûte un ordre sur ce compte, d’après les frais réellement payés et le barème publié du courtier.
          Un calcul, pas une consigne : la fiche ne dit pas s’il faut passer l’ordre.
        </p>
      </div>

      <form onSubmit={submit} className="bg-bg-card border border-border rounded-card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Field label="Montant envisagé (€)">
            <input
              inputMode="decimal"
              value={form.amount}
              onChange={set('amount')}
              placeholder="ex. 150"
              className={INPUT}
            />
          </Field>
          <Field label="Place de cotation">
            <select value={form.exchange} onChange={set('exchange')} className={INPUT}>
              <option value="">— aucune —</option>
              {Object.entries(EXCHANGE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Symbole (pour l’écart estimé)">
            <input value={form.symbol} onChange={set('symbol')} placeholder="ex. KO" className={INPUT} />
          </Field>
          <Field label="Devise du compte">
            <CurrencySelect value={form.accountCurrency} onChange={set('accountCurrency')} />
          </Field>
          <Field label="Devise de cotation du titre">
            <CurrencySelect value={form.orderCurrency} onChange={set('orderCurrency')} />
          </Field>
          <Field label="Jour de la séance">
            <input type="date" value={form.sessionDate} onChange={set('sessionDate')} className={INPUT} />
          </Field>
        </div>
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
          <button type="submit" className="px-3 py-1.5 text-xs rounded border border-border text-text-primary hover:bg-bg-hover">
            Calculer
          </button>
          <span className="text-xxs text-text-tertiary">
            Les deux devises sont déclarées par toi, jamais déduites ; la place n’est jamais déduite du symbole.
          </span>
        </div>
        {formErrors.includes('amount') && (
          <p className="mt-2 text-xs text-text-secondary">Montant illisible : un nombre positif, en euros.</p>
        )}
      </form>

      <TicketBody query={query} view={view} />
    </div>
  );
}

const INPUT = 'w-full bg-bg border border-border rounded px-2 py-1 text-sm text-text-primary';

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-xxs uppercase tracking-wide text-text-tertiary mb-1">{label}</span>
      {children}
    </label>
  );
}

function CurrencySelect({ value, onChange }) {
  return (
    <select value={value} onChange={onChange} className={INPUT}>
      <option value="">— non déclarée —</option>
      {DECLARABLE_CURRENCIES.map((c) => (
        <option key={c} value={c}>{c}</option>
      ))}
    </select>
  );
}

function TicketBody({ query, view }) {
  if (query.isLoading) return <LoadingSkeleton className="h-72" />;
  if (view?.state === 'refused') {
    return <DataUnavailable reason={`Place refusée par le serveur : ${view.detail ?? 'raison non servie'}`} />;
  }
  if (view?.state === 'unavailable') {
    return <DataUnavailable reason={view.reasonLabel ?? `Fiche non calculée (raison : ${view.reason}).`} />;
  }
  if (query.isError || !view || view.state === 'malformed') {
    return <DataUnavailable reason="Impossible de charger la fiche d’ordre." />;
  }
  return (
    <div className="space-y-4">
      <FeeCard view={view} />
      <AmountCard view={view} />
      <ScheduleCard schedule={view.schedule} missing={view.missing} />
      <SessionCard session={view.session} />
      <SpreadCard spread={view.spread} />
    </div>
  );
}

function Card({ title, children }) {
  return (
    <section className="bg-bg-card border border-border rounded-card p-4">
      <SectionHeader title={title} />
      <div className="mt-2 text-sm text-text-secondary space-y-2">{children}</div>
    </section>
  );
}

const Mono = ({ children }) => <span className="font-mono font-tabular text-text-primary">{children}</span>;

function FeeCard({ view }) {
  const f = view.fee;
  return (
    <Card title="Frais d’ordre observé">
      <div className="text-2xl font-mono font-tabular text-text-primary">{f.observedText}</div>
      <p>
        Médiane de ce qu’ont payé {countText(f.paid)} ordres, parmi {countText(f.reconciled)} rapprochés au centime,{' '}
        {f.periodText}.
        Montants payés relevés : <Mono>{f.valuesText}</Mono>.
      </p>
      {f.free > 0 && (
        <p>
          {countText(f.free)} ordres n’ont rien payé, et la règle de cette gratuité n’est pas connue : le frais affiché
          est celui d’un ordre payé.
        </p>
      )}
      <p>
        {countText(f.paidOverLimit, f.paid)} ordres payés ont coûté plus de {view.limitText} de leur montant.
      </p>
      {f.excluded.length > 0 && (
        <div>
          <p>
            {f.excluded.length === 1
              ? 'Un ordre ne se recoupe pas et n’est pas lu :'
              : `${countText(f.excluded.length)} ordres ne se recoupent pas et ne sont pas lus :`}
          </p>
          <ul className="list-disc pl-5 text-xs">
            {f.excluded.map((e) => (
              <li key={`${e.id}-${e.reason}`}>
                transaction n° {e.id ?? '—'} — <span className="font-mono">{e.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="pt-1">
        <p className="text-xs text-text-tertiary">
          Montant à partir duquel ce frais passe sous {view.limitText} — les trois sont servis, car une conversion de
          change mange une partie de la limite :
        </p>
        <dl className="mt-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {f.breakEven.map((b) => (
            <div key={b.key} className="border border-border rounded px-3 py-2">
              <dt className="text-xxs text-text-tertiary">{b.label}</dt>
              <dd className="font-mono font-tabular text-text-primary">{b.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

function AmountCard({ view }) {
  if (view.amount === null) {
    return (
      <Card title="Sur le montant envisagé">
        <p>{view.verdictReasonLabel ?? 'Aucun montant saisi.'}</p>
      </Card>
    );
  }
  return (
    <Card title={`Sur ${view.amountText}`}>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <Stat label="Frais d’ordre observé, rapporté au montant" value={view.ratioIfPaidText} />
        <Stat label="Coût connu (borne basse du coût complet)" value={view.lowerBoundText} />
        <Stat label="Coût connu, rapporté au montant" value={view.lowerBoundRatioText} />
      </dl>
      {view.limitExceeded === true ? (
        <p>
          Le coût connu dépasse {view.limitText} du montant. Comme ce n’est qu’une borne basse, le coût complet le
          dépasse aussi.
        </p>
      ) : (
        <p>{view.verdictReasonLabel ?? `Pas de conclusion sur la limite (raison : ${view.verdictReason ?? '—'}).`}</p>
      )}
    </Card>
  );
}

function Stat({ label, value }) {
  return (
    <div className="border border-border rounded px-3 py-2">
      <dt className="text-xxs text-text-tertiary">{label}</dt>
      <dd className="font-mono font-tabular text-text-primary">{value}</dd>
    </div>
  );
}

function ScheduleCard({ schedule, missing }) {
  if (!schedule) return null;
  const { commission: c, fx, tax } = schedule;
  return (
    <Card title="Barème publié du courtier, à côté">
      <p className="text-xs text-text-tertiary">
        {schedule.sourceName ?? 'Barème'} — en vigueur au {schedule.sourceDateText}.
      </p>
      <ul className="space-y-1.5">
        <li>
          <span className="text-text-primary">Commission</span> : {c.rateText} (minimum {c.minimumText}), le volume du
          mois {c.month ?? '—'} étant <Mono>{c.turnoverText}</Mono>
          {c.tierLabel ? `, ${c.tierLabel}` : ''} de {c.thresholdText}
          {c.feeText !== null ? <> — soit <Mono>{c.feeText}</Mono></> : null}.
          {c.contradictsObserved && (
            <span className="block text-xs text-text-tertiary">
              Le barème prévoit zéro là où le compte a payé : le frais affiché plus haut reste celui observé.
            </span>
          )}
        </li>
        <li>
          <span className="text-text-primary">Conversion de change</span> :{' '}
          {fx.applies === true ? (
            <>
              majoration de {fx.markupText} ({fx.pairText}) — soit <Mono>{fx.feeText ?? '—'}</Mono>, sans compter
              l’écart acheteur-vendeur du change, non publié.
            </>
          ) : (
            fx.reasonLabel ?? `non chiffrée (raison : ${fx.reason ?? '—'}).`
          )}
          <span className="block text-xs text-text-tertiary">
            Le week-end et les jours fériés la majoration passe à {fx.weekendMarkupText} ; la fiche ne sait pas dire si
            ton ordre tombe dans ce cas.
          </span>
        </li>
        <li>
          <span className="text-text-primary">Taxe locale</span> :{' '}
          {tax.feeText !== null ? (
            <>
              taux {tax.rateText} à l’achat — soit <Mono>{tax.feeText}</Mono>.
            </>
          ) : (
            tax.reasonLabel ?? `non chiffrée (raison : ${tax.reason ?? '—'}).`
          )}
          {tax.officialListCountries.length > 0 && (
            <span className="block text-xs text-text-tertiary">
              Les taxes sur transactions financières ({tax.officialListCountries.join(', ')}) ne s’appliquent qu’aux
              sociétés d’une liste officielle : jamais appliquées d’office ici.
            </span>
          )}
        </li>
      </ul>
      {schedule.totalText !== null && (
        <p>
          Total chiffré par le barème : <Mono>{schedule.totalText}</Mono>.
        </p>
      )}
      {missing.length > 0 && (
        <div className="text-xs text-text-tertiary">
          Ce que le coût complet devrait encore contenir et que la fiche ne sait pas chiffrer :
          <ul className="list-disc pl-5">
            {missing.map((m) => (
              <li key={m.key}>{m.label ?? <span className="font-mono">{m.key}</span>}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function SessionCard({ session }) {
  if (!session) return null;
  if (!session.session) {
    return (
      <Card title="Séance de la place">
        <p>{session.reasonLabel ?? `Séance non servie (raison : ${session.reason ?? '—'}).`}</p>
      </Card>
    );
  }
  const s = session.session;
  return (
    <Card title={`Séance — ${session.exchangeLabel ?? '—'}`}>
      {session.isSession === false && (
        <p>Le {session.askedDateText}, la place est fermée. Séance suivante :</p>
      )}
      <p>
        <Mono>{s.dateText}</Mono> — ouverture <Mono>{s.openLocal}</Mono>, clôture <Mono>{s.closeLocal}</Mono> (heure de
        la place, {session.timezone ?? '—'}) ; soit <Mono>{s.openUtc}</Mono> – <Mono>{s.closeUtc}</Mono> UTC.
      </p>
      {s.earlyClose === true && <p>Clôture anticipée ce jour-là.</p>}
    </Card>
  );
}

function SpreadCard({ spread }) {
  if (!spread) return null;
  return (
    <Card title={`Écart acheteur-vendeur estimé — ${spread.quoteSymbol ?? spread.symbol ?? '—'}`}>
      {spread.estimate === null ? (
        <p>{spread.reasonLabel ?? `Pas d’estimation (raison : ${spread.reason ?? '—'}).`}</p>
      ) : (
        <>
          <div className="text-2xl font-mono font-tabular text-text-primary">{spread.estimateText}</div>
          {spread.band && (
            <p>
              Précision de l’estimateur, mesurée par simulation pour une variation de {spread.band.volatilityText} par jour
              et un écart vrai de {spread.band.trueText} : entre{' '}
              <Mono>{spread.band.p10Text}</Mono> et <Mono>{spread.band.p90Text}</Mono> huit fois sur dix.
            </p>
          )}
        </>
      )}
      <p className="text-xs text-text-tertiary">
        Estimé sur les cours quotidiens ({countText(spread.sessions, spread.windowSessions)} séances, {spread.windowText}),
        jamais coté : aucune source ne sert les prix acheteur et vendeur. Aucune séance écartée ; la plus forte variation
        d’un jour de la fenêtre est de {spread.maxAbsDailyReturnText}. Plancher de mesure : {spread.floorText}. Cet écart
        n’entre pas dans le coût ci-dessus.
      </p>
    </Card>
  );
}
