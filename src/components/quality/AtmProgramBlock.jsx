import { useState } from 'react';
import { FileSearch } from 'lucide-react';
import { atmView } from '../../utils/atmProgram';
import { formatDateShort } from '../../utils/date';
import {
  ATM_TITLE,
  ATM_UNKNOWN_REASON,
  COUNT_UNKNOWN,
  EMPTY_LINE,
  LINK_TEXT,
  PHRASES_LABEL,
  SEPARATE_NOTE,
  SHOW_MORE,
  VISIBLE_FILINGS,
} from './atmLabels';

/**
 * Programme de vente au fil du marché (R13-3) : le bloc `atm_program` de
 * `/quality` (back #504), lu dans la MÊME requête que les scores (aucun appel de
 * plus). Deux lignes séparées, JAMAIS additionnées (arbitrage back #502,
 * option C) : les suppléments de vente déposés, puis les enregistrements qui
 * mentionnent un programme. Une mention, jamais une émission ni un nombre
 * d'actions ; un compte `null` se lit « recherche incomplète », jamais 0.
 *
 * Posé HORS de la branche des scores : un bloc refusé (hors couverture SEC,
 * SEC muette) n'enlève aucun score. États : refus servi (avant tout, ce n'est
 * pas une panne) → contenu ; un serveur d'avant #504 ne sert pas la clé : rien
 * n'est rendu. Le chargement et l'erreur de la requête sont ceux de l'onglet.
 */
export default function AtmProgramBlock({ view }) {
  const atm = atmView(view);
  if (!atm || atm.state === 'absent') return null;

  if (atm.state === 'refused') {
    return (
      <Frame>
        {atm.reasonText ? (
          <p className="text-xs text-text-secondary leading-relaxed">{atm.reasonText}</p>
        ) : (
          <p className="text-xs text-text-secondary">
            {ATM_UNKNOWN_REASON} <span className="font-mono">{atm.reasonCode ?? '—'}</span>
          </p>
        )}
      </Frame>
    );
  }

  return (
    <Frame subtitle={atm.windowStart && atm.asOf ? `du ${formatDateShort(atm.windowStart)} au ${formatDateShort(atm.asOf)}` : null}>
      {atm.meaningText ? (
        <p className="text-xs text-text-secondary leading-relaxed">{atm.meaningText}</p>
      ) : (
        atm.meaningCode && <p className="text-xxs text-text-tertiary font-mono">{atm.meaningCode}</p>
      )}

      <div className="space-y-3">
        {atm.lines.map((line) => (
          <Line key={line.id} line={line} />
        ))}
      </div>

      <p className="text-xxs text-text-tertiary leading-relaxed">{SEPARATE_NOTE}</p>
      {atm.completenessNote && <p className="text-xxs text-text-tertiary">{atm.completenessNote}</p>}
      {atm.phrases.length > 0 && (
        <p className="text-xxs text-text-tertiary">
          {PHRASES_LABEL} : <span className="font-mono">{atm.phrases.join(' · ')}</span>
        </p>
      )}
    </Frame>
  );
}

function Line({ line }) {
  const [open, setOpen] = useState(false);
  const shown = open ? line.filings : line.filings.slice(0, VISIBLE_FILINGS);
  const hidden = line.filings.length - shown.length;
  return (
    <section className="border border-border/50 rounded-card p-3 space-y-2" aria-label={line.label}>
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <h4 className="text-sm text-text-primary">{line.label}</h4>
        {line.count !== null ? (
          <span className="text-sm text-text-primary font-mono font-tabular">{line.count}</span>
        ) : (
          <span className="text-xs text-text-tertiary">
            {line.countReasonText ?? (
              <>
                {COUNT_UNKNOWN} <span className="font-mono">{line.countReasonCode ?? '—'}</span>
              </>
            )}
          </span>
        )}
      </div>
      <p className="text-xxs text-text-tertiary leading-relaxed">{line.note}</p>

      {line.empty ? (
        <p className="text-xs text-text-secondary">{EMPTY_LINE}</p>
      ) : (
        line.filings.length > 0 && (
          <ul className="divide-y divide-border/40">
            {shown.map((f) => (
              <li key={f.key} className="py-1 flex items-baseline gap-3 flex-wrap text-xs">
                <span className="font-mono font-tabular text-text-primary">
                  {f.filingDate ? formatDateShort(f.filingDate) : '—'}
                </span>
                <span className="font-mono text-text-secondary">{f.form ?? '—'}</span>
                {f.url ? (
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-text-secondary underline hover:text-text-primary"
                  >
                    {LINK_TEXT}
                    {f.accession && <span className="font-mono"> · {f.accession}</span>}
                  </a>
                ) : (
                  f.accession && <span className="font-mono text-text-tertiary">{f.accession}</span>
                )}
              </li>
            ))}
          </ul>
        )
      )}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-xxs text-text-secondary underline hover:text-text-primary"
        >
          {SHOW_MORE(hidden)}
        </button>
      )}
    </section>
  );
}

function Frame({ subtitle, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <FileSearch size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{ATM_TITLE}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary font-mono">· {subtitle}</span>}
      </div>
      {children}
    </div>
  );
}
