import { FileText } from 'lucide-react';
import { formatCurrency, formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { formatAsTagged } from '../../utils/proxyCircular';
import {
  CIRCULAR_TITLE,
  CLOSE_COLUMNS,
  CLOSE_NOTE,
  CLOSE_STATUS_TEXT,
  CLOSE_TITLE,
  CLOSE_TOTAL,
  FLAG_LABELS,
  INTRO,
  MEMBER_TITLE,
  PEERS_LANGUAGE,
  PEERS_NONE,
  PEERS_TITLE,
  PEERS_TRUNCATED,
  POLICY_LABEL,
  POLICY_TITLE,
  PRICE_CHANGE_NOTE,
  PUBLISHED_EMPTY,
  TIMING_TITLE,
  TRI_STATE_TEXT,
  UNKNOWN_STATUS,
  UNREADABLE,
} from './circularLabels';

/**
 * Ce que la circulaire balise encore (R42-2), sur les trois blocs que le back
 * #525 ajoute à `/governance`. Aucune requête de plus : la vue arrive avec le
 * reste de l'onglet (`data.circular`, `circularView`).
 *
 * Recopie, jamais jugement : un drapeau se lit « Oui / Non, tel que balisé »
 * ou « Non balisé », et le tableau 402(x) garde le texte publié, la date du
 * fait et les montants tels que balisés. La devise est le dollar parce que la
 * famille est US seulement (refus `out_of_coverage` avant tout appel réseau).
 *
 * Un corps d'avant #525 (`served: false`) ne rend rien.
 */
export default function ProxyCircularBlock({ circular }) {
  if (!circular?.served) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-4">
      <div className="flex items-center gap-2">
        <FileText size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-sm font-semibold text-text-primary">{CIRCULAR_TITLE}</h3>
      </div>
      <p className="text-xs text-text-secondary leading-relaxed">{INTRO}</p>

      {circular.unreadable ? (
        <p className="text-sm text-text-secondary">{UNREADABLE}</p>
      ) : (
        <>
          <section className="space-y-2">
            <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{POLICY_TITLE}</h4>
            <ul>
              <FlagRow label={POLICY_LABEL} value={circular.policyAdopted} />
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{TIMING_TITLE}</h4>
            <ul className="divide-y divide-border/40">
              {circular.flags.map((f) => (
                <FlagRow key={f.key} label={FLAG_LABELS[f.key] ?? f.key} value={f.value} />
              ))}
            </ul>
          </section>

          <CloseToMnpi circular={circular} />

          <section className="space-y-2">
            <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{PEERS_TITLE}</h4>
            {circular.peers ? (
              <>
                <p className="text-xs text-text-primary leading-relaxed whitespace-pre-line">{circular.peers.text}</p>
                <p className="text-xxs text-text-tertiary">
                  {PEERS_LANGUAGE}
                  {circular.peers.truncated === true && <> {PEERS_TRUNCATED(circular.peers.chars)}</>}
                </p>
              </>
            ) : (
              <p className="text-xs text-text-secondary">{PEERS_NONE}</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function FlagRow({ label, value }) {
  return (
    <li className="list-none py-1.5 flex items-baseline justify-between gap-4 text-xs">
      <span className="text-text-secondary leading-snug">{label}</span>
      <span className={`shrink-0 ${value === null ? 'text-text-tertiary' : 'text-text-primary'}`}>
        {TRI_STATE_TEXT(value)}
      </span>
    </li>
  );
}

function CloseToMnpi({ circular }) {
  const { closeStatus, closeStatusKnown, closeRows, closeTotal } = circular;

  let body;
  if (closeStatus === 'published' && closeRows && closeRows.length > 0) {
    body = (
      <>
        <p className="text-xxs text-text-tertiary">{CLOSE_TOTAL(closeRows.length, closeTotal)}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
                {CLOSE_COLUMNS.map((c, i) => (
                  <th key={c.key} className={`py-1.5 font-medium ${i < 2 ? 'text-left pr-3' : 'text-right pl-3'}`}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {closeRows.map((r) => (
                <tr key={r.key} className="border-t border-border/40">
                  <td className="py-1.5 pr-3 text-text-primary" title={MEMBER_TITLE(r.executiveMember, r.awardTypeMember)}>
                    {r.publishedText ?? '—'}
                  </td>
                  <td className="py-1.5 pr-3 font-mono font-tabular text-text-primary">
                    {r.factDate ? formatDateShort(r.factDate) : '—'}
                  </td>
                  <td className="py-1.5 pl-3 text-right font-mono font-tabular text-text-primary">
                    {formatCurrency(r.exercisePrice, 'USD')}
                  </td>
                  <td className="py-1.5 pl-3 text-right font-mono font-tabular text-text-primary">
                    {formatCurrency(r.grantDateFairValue, 'USD', 0)}
                  </td>
                  <td className="py-1.5 pl-3 text-right font-mono font-tabular text-text-primary">
                    {formatNumber(r.underlyingSecurities, 0)}
                  </td>
                  <td className="py-1.5 pl-3 text-right font-mono font-tabular text-text-primary">
                    {formatAsTagged(r.marketPriceChangeAsTagged)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xxs text-text-tertiary leading-relaxed">{CLOSE_NOTE}</p>
        <p className="text-xxs text-text-tertiary leading-relaxed">{PRICE_CHANGE_NOTE}</p>
      </>
    );
  } else if (closeStatus === 'published') {
    // Statut « publié » sans ligne lisible : on ne le réécrit ni en « aucune »
    // ni en « non balisé ».
    body = <p className="text-xs text-text-secondary">{PUBLISHED_EMPTY}</p>;
  } else if (closeStatusKnown && CLOSE_STATUS_TEXT[closeStatus]) {
    body = <p className="text-xs text-text-secondary">{CLOSE_STATUS_TEXT[closeStatus]}</p>;
  } else if (closeStatus !== null && !closeStatusKnown) {
    body = (
      <p className="text-xs text-text-tertiary">
        {UNKNOWN_STATUS} <span className="font-mono">{closeStatus}</span>
      </p>
    );
  } else {
    body = <p className="text-xs text-text-secondary">{CLOSE_STATUS_TEXT.not_tagged}</p>;
  }

  return (
    <section className="space-y-2">
      <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{CLOSE_TITLE}</h4>
      {body}
    </section>
  );
}
