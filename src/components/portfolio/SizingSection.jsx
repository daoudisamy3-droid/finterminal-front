import { useMemo, useState } from 'react';
import { DataUnavailable, LoadingSkeleton, SectionHeader } from '../ui';
import { usePortfolioSizing } from '../../hooks/usePortfolioSizing';
import { buildSizingParams, sizingView } from '../../utils/portfolioSizing';

/**
 * Sous-onglet « Portefeuille › Taille selon la volatilité » —
 * `GET /portfolio/sizing`.
 *
 * UNE ARITHMÉTIQUE, SANS VERDICT NI CONSIGNE. Les poids qu'une règle 1/σ donne
 * aux lignes actuelles, puis ce que deux plafonds (par sous-jacent, par
 * secteur) en font. Les plafonds sont lus EN PREMIER : quand ils mordent, ce
 * sont eux qui fixent les poids, pas la volatilité. Le panier en actions
 * entières n'apparaît que sur un montant saisi, en bloc séparé, avec le
 * montant en dessous duquel la cible n'est pas exprimable.
 *
 * Toute la lecture du payload vit dans `utils/portfolioSizing.js`, vérifiée par
 * `npm run check:sizing`.
 */
export default function SizingSection({ active = true }) {
  const [amount, setAmount] = useState('');
  const [submitted, setSubmitted] = useState({});
  const [formErrors, setFormErrors] = useState([]);
  const query = usePortfolioSizing(submitted, { enabled: active });
  const view = useMemo(() => (query.data ? sizingView(query.data) : null), [query.data]);
  const currency = view?.state === 'ready' ? view.currency : null;

  const submit = (e) => {
    e.preventDefault();
    const { params, errors } = buildSizingParams({ amount });
    setFormErrors(errors);
    if (errors.length === 0) setSubmitted(params);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-text-primary">Taille selon la volatilité</h1>
        <p className="text-xs text-text-secondary mt-1">
          Les poids qu’une règle simple donnerait aux lignes actuelles : chaque ligne pèse d’autant moins que son cours
          varie, dans la limite de deux plafonds. Un calcul, pas une consigne : la page ne dit pas quoi faire de ces
          poids.
        </p>
      </div>

      <form onSubmit={submit} className="bg-bg-card border border-border rounded-card p-4">
        <label className="block max-w-xs">
          <span className="block text-xxs uppercase tracking-wide text-text-tertiary mb-1">
            Montant envisagé{currency ? ` (${currency})` : ''}
          </span>
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="ex. 1000"
            className="w-full bg-bg border border-border rounded px-2 py-1 text-sm text-text-primary"
          />
        </label>
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
          <button type="submit" className="px-3 py-1.5 text-xs rounded border border-border text-text-primary hover:bg-bg-hover">
            Calculer le panier
          </button>
          <span className="text-xxs text-text-tertiary">
            Facultatif. Le montant est lu dans la devise de mesure du bloc risque, sans conversion ; case vide = poids
            seuls.
          </span>
        </div>
        {formErrors.includes('amount') && (
          <p className="mt-2 text-xs text-text-secondary">Montant illisible : un nombre positif.</p>
        )}
      </form>

      <SizingBody query={query} view={view} />
    </div>
  );
}

function SizingBody({ query, view }) {
  if (query.isLoading) return <LoadingSkeleton className="h-72" />;
  if (view?.state === 'unavailable') {
    return <DataUnavailable reason={view.detail ?? 'Aucune position ouverte : rien à répartir.'} />;
  }
  if (query.isError || !view || view.state === 'malformed') {
    return <DataUnavailable reason="Impossible de charger la taille selon la volatilité." />;
  }
  return (
    <div className="space-y-4">
      <CapsCard view={view} />
      <WeightsCard view={view} />
      <TotalsCard view={view} />
      <BasketCard view={view} />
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

function CapsCard({ view }) {
  return (
    <Card title="Ce qui a fixé les poids">
      <p>
        Plafonds : <Mono>{view.lineCapText}</Mono> par sous-jacent (deux lignes du même titre en partagent un),{' '}
        <Mono>{view.sectorCapText}</Mono> par secteur. Calcul sur les clôtures du <Mono>{view.asOfText}</Mono>.
      </p>
      {view.binding.length === 0 ? (
        <p>Aucun plafond n’a mordu : les poids sont ceux de la seule volatilité.</p>
      ) : (
        <>
          <p>
            {view.binding.length === 1
              ? 'Un plafond a mordu'
              : `${view.binding.length} plafonds ont mordu`}
            {view.passes !== null ? `, en ${view.passes} passes` : ''} : les poids après plafonds ne sont pas ceux que
            la seule volatilité donnerait, et une ligne très volatile peut y gagner du poids parce que le reste n’a
            qu’une destination.
          </p>
          <ul className="list-disc pl-5">
            {view.binding.map((b) => (
              <li key={b.code}>
                {b.label ?? <span className="font-mono">{b.code}</span>}
                {b.label && <> : <Mono>{b.target}</Mono></>}
              </li>
            ))}
          </ul>
        </>
      )}
      {view.sigmaSourceLabel && <p className="text-xs text-text-tertiary">{view.sigmaSourceLabel}</p>}
    </Card>
  );
}

function WeightsCard({ view }) {
  return (
    <Card title="Poids par ligne">
      {view.sharedGroups.map((g) => (
        <p key={g.underlying}>
          {g.members.join(' et ')} sont deux lignes du même titre (<Mono>{g.underlying}</Mono>) : elles partagent un
          seul plafond.
        </p>
      ))}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-tertiary text-left">
              <th className="py-1 pr-3 font-normal">Ligne</th>
              <th className="py-1 pr-3 font-normal">Secteur</th>
              <th className="py-1 pr-3 font-normal text-right">Volatilité annualisée</th>
              <th className="py-1 pr-3 font-normal text-right">Selon la seule volatilité</th>
              <th className="py-1 font-normal text-right">Après plafonds</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.line} className="border-t border-border">
                <td className="py-1 pr-3 font-mono text-text-primary">{r.line}</td>
                <td className="py-1 pr-3">{r.sectorText}</td>
                <td className="py-1 pr-3 text-right font-mono font-tabular">{r.sigmaText}</td>
                {r.refused ? (
                  <td className="py-1" colSpan={2}>
                    {r.refusedLabel ?? <span className="font-mono">{r.refusedReason}</span>}
                  </td>
                ) : (
                  <>
                    <td className="py-1 pr-3 text-right font-mono font-tabular">{r.beforeText}</td>
                    <td className="py-1 text-right font-mono font-tabular text-text-primary">{r.afterText}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view.linesWithoutSector.length > 0 && (
        <p>
          Secteur inconnu pour {view.linesWithoutSector.join(', ')} : aucun plafond de secteur ne s’y applique, et{' '}
          {view.linesWithoutSector.length === 1 ? 'son poids' : 'leur poids cumulé'}{' '}
          (<Mono>{view.uncappedWeightText}</Mono>) n’est compté dans aucun secteur.
        </p>
      )}
    </Card>
  );
}

function TotalsCard({ view }) {
  return (
    <Card title="Totaux par secteur et par sous-jacent">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-xxs uppercase tracking-wide text-text-tertiary mb-1">Par secteur</p>
          <dl className="space-y-1">
            {view.bySector.map((s) => (
              <div key={s.key} className="flex justify-between gap-3">
                <dt>{s.label}</dt>
                <dd className="font-mono font-tabular text-text-primary">{s.text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <p className="text-xxs uppercase tracking-wide text-text-tertiary mb-1">Par sous-jacent</p>
          <dl className="space-y-1">
            {view.byUnderlying.map((u) => (
              <div key={u.key} className="flex justify-between gap-3">
                <dt className="font-mono">{u.key}</dt>
                <dd className="font-mono font-tabular text-text-primary">{u.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Card>
  );
}

function BasketCard({ view }) {
  const b = view.basket;
  if (!b) {
    return (
      <Card title="Panier en actions entières">
        <p>Aucun montant saisi : pas de panier. Saisis un montant pour voir combien d’actions entières il permet.</p>
      </Card>
    );
  }
  return (
    <Card title={`Panier en actions entières sur ${b.amountText}`}>
      <p>
        Montant en dessous duquel au moins une ligne reçoit zéro action : <Mono>{b.minAmountText}</Mono>.
      </p>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <Stat label="Investi en actions entières" value={b.investedText} />
        <Stat label="Non investi" value={b.uninvestedText} />
        <Stat label="Plus grand écart entre poids visé et poids obtenu" value={b.maxDriftText} />
      </dl>
      {b.nothingBought ? (
        <p>Aucune ligne ne reçoit une action entière à ce montant : rien n’est investi, et aucun poids obtenu n’existe.</p>
      ) : (
        b.zeroShareLines.length > 0 && (
          <p>
            Zéro action pour {b.zeroShareLines.join(', ')} : ce panier ne réalise pas les poids cibles.
          </p>
        )
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-tertiary text-left">
              <th className="py-1 pr-3 font-normal">Ligne</th>
              <th className="py-1 pr-3 font-normal text-right">Poids visé</th>
              <th className="py-1 pr-3 font-normal text-right">Montant visé</th>
              <th className="py-1 pr-3 font-normal text-right">Cours</th>
              <th className="py-1 pr-3 font-normal text-right">Actions</th>
              <th className="py-1 pr-3 font-normal text-right">Montant</th>
              <th className="py-1 pr-3 font-normal text-right">Poids obtenu</th>
              <th className="py-1 font-normal text-right">Minimum pour une action</th>
            </tr>
          </thead>
          <tbody>
            {b.lines.map((l) => (
              <tr key={l.line} className="border-t border-border">
                <td className="py-1 pr-3 font-mono text-text-primary">{l.line}</td>
                {l.reason ? (
                  <td className="py-1" colSpan={7}>
                    {l.reasonLabel ?? <span className="font-mono">{l.reason}</span>}
                  </td>
                ) : (
                  <>
                    <td className="py-1 pr-3 text-right font-mono font-tabular">{l.targetWeightText}</td>
                    <td className="py-1 pr-3 text-right font-mono font-tabular">{l.targetAmountText}</td>
                    <td className="py-1 pr-3 text-right font-mono font-tabular">{l.priceText}</td>
                    <td className="py-1 pr-3 text-right font-mono font-tabular text-text-primary">{l.sharesText}</td>
                    <td className="py-1 pr-3 text-right font-mono font-tabular">{l.spentText}</td>
                    <td className="py-1 pr-3 text-right font-mono font-tabular">{l.weightAfterText}</td>
                    <td className="py-1 text-right font-mono font-tabular">
                      {b.floors.find((f) => f.line === l.line)?.text ?? '—'}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-tertiary">
        Montants en {view.currency ?? 'devise non servie'}, aux clôtures du {view.asOfText} : la même valorisation que
        les volatilités, pas les prix de marché de l’onglet Portefeuille. Frais d’ordre non compris.
      </p>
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
