import { formatLargeNumber } from '../../utils/format';

const CURRENCY = '$';

const REASONS = {
  several_peos:
    'La circulaire déclare plusieurs dirigeants cette année-là. Leurs montants ne sont pas additionnés.',
  ambiguous_peo:
    'La circulaire déclare des montants qui ne permettent pas de trancher : aucun n’est repris.',
};

// Les années sans barre du graphique, avec leur raison (F132).
export default function PeoYearsBlock({ years }) {
  if (!years?.length) return null;

  return (
    <div className="mt-4 border-t border-border pt-3 space-y-3">
      <h4 className="text-xs font-semibold text-text-primary">Années sans barre</h4>
      {years.map((y) => (
        <div key={y.year}>
          <p className="text-xxs text-text-tertiary leading-relaxed">
            <span className="text-text-secondary font-semibold">{y.year}</span>
            {' — '}
            {REASONS[y.reason] ?? `Montant non repris (motif : ${y.reason}).`}
          </p>
          {y.people.length > 0 && (
            <table className="w-full mt-1 text-xxs">
              <thead>
                <tr className="text-text-tertiary">
                  <th className="text-left font-normal">Dirigeant</th>
                  <th className="text-right font-normal">Attribuée</th>
                  <th className="text-right font-normal">Effectivement versée</th>
                </tr>
              </thead>
              <tbody>
                {y.people.map((p) => (
                  <tr key={p.key} className="text-text-primary">
                    <td className="text-left">{p.name ?? 'Nom non déclaré'}</td>
                    <td className="text-right font-mono">{formatLargeNumber(p.granted, CURRENCY)}</td>
                    <td className="text-right font-mono">{formatLargeNumber(p.paid, CURRENCY)}</td>
                  </tr>
                ))}
                {y.combined && (
                  <tr className="border-t border-border text-text-secondary">
                    <td className="text-left">
                      Les {y.people.length === 2 ? 'deux' : y.people.length} ensemble, montant publié
                    </td>
                    <td className="text-right font-mono">{formatLargeNumber(y.combined.granted, CURRENCY)}</td>
                    <td className="text-right font-mono">{formatLargeNumber(y.combined.paid, CURRENCY)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      ))}
    </div>
  );
}
