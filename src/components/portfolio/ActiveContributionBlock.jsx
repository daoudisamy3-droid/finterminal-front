import { formatNumber } from '../../utils/format';
import { CONTRIBUTION_ABSOLUTE, CONTRIBUTION_METHOD } from './activeContributionLabels';

const TH = 'py-1 px-2 text-xxs font-normal uppercase tracking-wider text-text-tertiary';
const NUM = 'py-1.5 px-2 text-right font-mono font-tabular text-xs whitespace-nowrap';

function Num({ children }) {
  return <span className="font-mono font-tabular text-text-primary">{children}</span>;
}

function Frame({ children }) {
  return (
    <div className="border border-border rounded-card bg-bg p-3 space-y-3">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        Ce que chaque ligne a apporté face à l’indice
      </div>
      {children}
    </div>
  );
}

/**
 * L'écart avec l'indice réparti ligne par ligne (F46), dans l'ordre servi. Une
 * contribution n'est jamais seule : sa différence entre les deux méthodes est
 * dans la colonne voisine. Aucune ligne de total, aucune teinte de sens.
 */
export default function ActiveContributionBlock({ contribution, benchmarkSymbol }) {
  if (!contribution) return null;

  if (contribution.state === 'unavailable') {
    const { reason } = contribution;
    return (
      <Frame>
        <p className="text-xs text-text-secondary">
          {reason.label ?? <span className="font-mono">{reason.code}</span>}
        </p>
      </Frame>
    );
  }

  if (contribution.state === 'unreadable') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">
          Le détail servi utilise une méthode que cet écran ne connaît pas : il n’est pas affiché.
        </p>
      </Frame>
    );
  }

  const { worst, merged, withoutIsin } = contribution;

  return (
    <Frame>
      <p className="text-xs text-text-secondary">
        Écart de TWR avec l’indice {benchmarkSymbol ?? ''} : <Num>{contribution.gapText}</Num> (portefeuille{' '}
        <Num>{contribution.portfolioText}</Num>, indice <Num>{contribution.benchmarkText}</Num>
        {contribution.sessions !== null && <>, {formatNumber(contribution.sessions, 0)} séances</>}).
      </p>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Ligne</th>
              <th className={`${TH} text-right`}>Part de l’écart (Carino)</th>
              <th className={`${TH} text-right`}>Carino moins Menchero</th>
              <th className={`${TH} text-right border-l border-border`}>Apporté au TWR</th>
              <th className={`${TH} text-right`}>Poids moyen</th>
              <th className={`${TH} text-right`}>Séances</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {contribution.lines.map((l) => (
              <tr key={l.ticker} data-contribution={l.ticker}>
                <td className="py-1.5 px-2 font-mono text-xs text-text-secondary">{l.ticker}</td>
                <td className={`${NUM} text-text-primary`}>{l.activeText}</td>
                <td className={`${NUM} text-text-tertiary`}>{l.linkGapText}</td>
                <td className={`${NUM} text-text-secondary border-l border-border`}>{l.absoluteText}</td>
                <td className={`${NUM} text-text-tertiary`}>{l.weightText}</td>
                <td className={`${NUM} text-text-tertiary`}>{formatNumber(l.sessions, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {worst && (
        <p className="text-xxs text-text-secondary leading-relaxed">
          La méthode change le chiffre. Le plus gros écart entre les deux est sur {worst.ticker} :{' '}
          <Num>{worst.activeText}</Num> par Carino, <Num>{worst.mencheroText}</Num> par Menchero.
        </p>
      )}

      {merged.map((g) => (
        <p key={g.isin} className="text-xxs text-text-secondary leading-relaxed">
          Même titre (ISIN {g.isin}), {g.tickers} ensemble : part de l’écart <Num>{g.activeText}</Num> par
          Carino, <Num>{g.mencheroText}</Num> par Menchero ; apporté au TWR <Num>{g.absoluteText}</Num> ;
          poids moyen <Num>{g.weightText}</Num>.
        </p>
      ))}
      {withoutIsin.length > 0 && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          Sans code ISIN, jamais rapprochée d’une autre : {withoutIsin.join(', ')}.
        </p>
      )}

      {/* `note` n'est pas recopiée : elle cite un nom de champ (même remède que F45). */}
      <p className="text-xxs text-text-tertiary leading-relaxed">{CONTRIBUTION_METHOD}</p>
      <p className="text-xxs text-text-tertiary leading-relaxed">{CONTRIBUTION_ABSOLUTE}</p>
    </Frame>
  );
}
