import { Scale } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { justifiedView } from '../../utils/justifiedMultiples';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import {
  ABOVE_COST_LABELS,
  GRID_INCOMPLETE,
  JUSTIFIED_MALFORMED,
  JUSTIFIED_NOT_SERVED,
  JUSTIFIED_SUBTITLE,
  JUSTIFIED_TITLE,
  JUSTIFIED_UNKNOWN_REASON,
  JUSTIFIED_UNREACHABLE,
  NEGATIVE_IMPLIED_NOTE,
  NEGATIVE_ROE_NOTE,
  NO_DEFAULT_GROWTH,
  OBSERVED_BASIS_NOTE,
  PB_OBSERVED_LABEL,
  PE_OBSERVED_LABEL,
  SUSTAINABLE_ROLE,
} from './justifiedMultiplesLabels';

/**
 * Multiples justifiés (R38-2, back #348), dans Valorisation › Pairs.
 *
 * Même route et même clé de requête que les modèles de fonds propres de la
 * vue Intrinsèque (paramètres par défaut) : ouvrir les deux vues ne relit
 * rien. Ordre de lecture tranché au back (Phase 0 R38-0, C2) : les
 * croissances implicites d'abord, puis la grille du P/B justifié (0 à 3 %),
 * puis celle du P/E justifié en avant (1 à 3 %), chacune avec son multiple
 * observé sur la même base et sa sensibilité, puis la croissance durable,
 * un constat.
 *
 * Quatre états, dans l'ordre du dépôt : chargement, refus de couverture (une
 * réponse, AVANT l'erreur), erreur, contenu — plus le corps illisible, le
 * serveur d'avant #348 et le bloc refusé avec sa raison.
 */
export default function JustifiedMultiplesBlock({ query }) {
  const { data: view, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className="h-72" />;
  if (view?.state === 'refused') {
    return <CoverageRefusal view={view.refusal} title={JUSTIFIED_TITLE} />;
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={JUSTIFIED_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{JUSTIFIED_MALFORMED}</p>
      </Frame>
    );
  }

  const jm = justifiedView(view.justifiedRaw);
  const ccy = view.quoteCurrency;
  return (
    <Frame>
      {jm.state === 'not_served' && <p className="text-xs text-text-secondary">{JUSTIFIED_NOT_SERVED}</p>}
      {jm.state === 'malformed' && <p className="text-xs text-text-secondary">{JUSTIFIED_MALFORMED}</p>}
      {jm.state === 'refused' && <Why term={jm} />}
      {jm.state === 'content' && <Content jm={jm} />}
      <p className="text-xxs text-text-tertiary">
        Cours {formatCurrency(view.price, ccy)} au {formatDateShort(view.priceDate)} · coût des fonds propres r{' '}
        {pct(view.costOfEquity?.value)} · comptes en {view.currency ?? '—'}
        {view.cik ? ` · CIK ${view.cik}` : ''}
      </p>
    </Frame>
  );
}

// ---------------------------------------------------------------------------

const pct = (v, decimals = 2) => formatPercent(v, { withSign: false, decimals });
const signedPct = (v, decimals = 2) => formatPercent(v, { withSign: true, decimals });
const mult = (v) => (v === null || v === undefined ? '—' : `${formatNumber(v, 2)}×`);

function Content({ jm }) {
  const { implied, priceToBook: pb, forwardPe: pe, sustainable: sg } = jm;
  return (
    <div className="space-y-4">
      {/* Les croissances implicites PASSENT DEVANT. */}
      <SubBlock title="Croissance que le multiple observé suppose">
        {implied.priceToBook.value !== null ? (
          <Row label="Croissance que le P/B observé suppose">{signedPct(implied.priceToBook.value)}</Row>
        ) : (
          <Why term={implied.priceToBook} />
        )}
        {implied.priceToBook.value !== null && implied.priceToBook.value < 0 && (
          <p className="text-xs text-text-secondary leading-relaxed">{NEGATIVE_IMPLIED_NOTE}</p>
        )}
        {implied.priceToBook.formula && (
          <p className="text-xxs text-text-tertiary font-mono">{implied.priceToBook.formula.replace(/−/g, '-')}</p>
        )}
        <Row label="Croissance que le P/E en avant suppose">
          {implied.forwardPe.value !== null ? signedPct(implied.forwardPe.value) : '—'}
        </Row>
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {implied.forwardPe.value !== null
            ? 'Même chiffre que le Gordon inversé de la vue Intrinsèque : le P/E en avant justifié et le dividende actualisé sont un seul modèle.'
            : 'Non servie : le P/E en avant n’est pas défini pour ce titre (raison ci-dessous).'}
        </p>
        <p className="text-xxs text-text-tertiary leading-relaxed">{NO_DEFAULT_GROWTH}</p>
      </SubBlock>

      <SubBlock title="P/B justifié — à quatre croissances, jamais une colonne seule">
        <Row label={PB_OBSERVED_LABEL}>{mult(pb.observed)}</Row>
        <Row label="Rentabilité prévue des fonds propres (BPA prévu ÷ B₀)">{pct(pb.roeNext, 1)}</Row>
        <GridTable label="P/B du modèle" grid={pb.grid} />
        {pb.grid.complete && (
          <p className="text-xxs text-text-tertiary leading-relaxed">
            Sensibilité servie : {pct(pb.swing, 1)} du multiple à 2 % entre 1 % et 3 % de croissance.
          </p>
        )}
        {pb.roeNext !== null && pb.roeNext < 0 && (
          <p className="text-xs text-text-secondary leading-relaxed">{NEGATIVE_ROE_NOTE}</p>
        )}
        {pb.formula && <p className="text-xxs text-text-tertiary font-mono">{pb.formula.replace(/−/g, '-')}</p>}
      </SubBlock>

      <SubBlock title="P/E justifié en avant — à trois croissances, jamais une colonne seule">
        {pe.computed ? (
          <>
            <Row label={PE_OBSERVED_LABEL}>{mult(pe.observed)}</Row>
            <Row label="Taux de distribution en avant (D₀ ÷ BPA prévu)">{pct(pe.payout, 1)}</Row>
            <GridTable label="P/E du modèle" grid={pe.grid} />
            {pe.grid.complete && (
              <p className="text-xxs text-text-tertiary leading-relaxed">
                Sensibilité servie : {pct(pe.swing, 1)} du multiple à 2 % entre 1 % et 3 % de croissance.
              </p>
            )}
          </>
        ) : (
          <Why term={pe} />
        )}
        {pe.formula && <p className="text-xxs text-text-tertiary font-mono">{pe.formula.replace(/−/g, '-')}</p>}
      </SubBlock>

      <SubBlock title="Croissance durable — un constat">
        {sg.value !== null ? (
          <>
            <Row label="Rentabilité prévue × part non distribuée">{pct(sg.value, 1)}</Row>
            {sg.aboveCostOfEquity !== null && (
              <p className="text-xs text-text-secondary leading-relaxed">
                Elle est {ABOVE_COST_LABELS[String(sg.aboveCostOfEquity)]}
              </p>
            )}
          </>
        ) : (
          <Why term={sg} />
        )}
        <p className="text-xxs text-text-tertiary leading-relaxed">{SUSTAINABLE_ROLE}</p>
        {sg.formula && <p className="text-xxs text-text-tertiary font-mono">{sg.formula.replace(/−/g, '-')}</p>}
      </SubBlock>

      <p className="text-xxs text-text-tertiary leading-relaxed">{OBSERVED_BASIS_NOTE}</p>
    </div>
  );
}

function GridTable({ label, grid }) {
  if (!grid.complete) return <p className="text-xs text-text-secondary leading-relaxed">{GRID_INCOMPLETE}</p>;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-xxs uppercase tracking-wider text-text-tertiary border-b border-border">
          <th className="py-1 pr-4 font-medium">Croissance perpétuelle</th>
          {grid.cells.map((c) => (
            <th key={c.key} className="py-1 pr-4 font-medium text-right">
              {pct(c.rate, 0)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="py-1 pr-4 text-text-secondary">{label}</td>
          {grid.cells.map((c) => (
            <td key={c.key} className="py-1 pr-4 text-right font-mono font-tabular text-text-primary">
              {mult(c.value)}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** Statut avant la valeur ; un `null` porte sa raison servie, ou son code. */
function Why({ term }) {
  if (!term) return null;
  const { status, reason } = term;
  return (
    <div className="space-y-1 text-xs text-text-secondary leading-relaxed">
      {status && <p>Statut : {status.text ?? <span className="font-mono">{status.code}</span>}</p>}
      {reason &&
        (reason.text ? (
          <p>{reason.text}</p>
        ) : (
          <p>
            {JUSTIFIED_UNKNOWN_REASON} <span className="font-mono">{reason.code}</span>
          </p>
        ))}
    </div>
  );
}

function SubBlock({ title, children }) {
  return (
    <div className="border border-border rounded-card p-4 space-y-2">
      <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{title}</h4>
      {children}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-xs">
      <span className="text-text-secondary">{label}</span>
      <span className="font-mono font-tabular text-text-primary text-right">{children}</span>
    </div>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Scale size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{JUSTIFIED_TITLE}</h3>
        </div>
        <p className="text-xs text-text-secondary leading-relaxed">{JUSTIFIED_SUBTITLE}</p>
      </div>
      {children}
    </div>
  );
}
