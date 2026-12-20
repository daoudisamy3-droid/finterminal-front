/**
 * Trimestres déposés à la SEC (10-Q), à côté des trimestres Yahoo — R2-3.
 *
 * Rendu seul : la logique vit dans `src/utils/quarters10q.js`, vérifiée par
 * `npm run check:quarters-10q`.
 *
 * Un TÉMOIN, jamais un remplaçant : la colonne Yahoo reste à côté, chaque
 * chiffre 10-Q porte son tag, son formulaire et son dépôt. Aucune somme : le
 * quatrième trimestre n'est dans aucun 10-Q, donc aucun douze-mois ne se forme
 * ici. Aucun écart calculé, aucune couleur de jugement : deux colonnes, lues
 * l'une à côté de l'autre.
 */

import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import {
  conceptRows,
  depthLine,
  longQuarterLine,
  provenanceView,
  QUARTER_CONCEPTS,
  unavailableLine,
} from '../../utils/quarters10q';

export default function Quarters10qSection({ result, yahooResult }) {
  const { data, isLoading, isError } = result;

  if (isLoading) return <LoadingSkeleton className="h-64" />;
  if (data?.unavailable) {
    return <CoverageRefusal view={data.refusal} title="Trimestres déposés à la SEC (10-Q)" />;
  }
  if (isError || !data) {
    return <DataUnavailable reason="Trimestres 10-Q indisponibles pour ce ticker" />;
  }
  if (!data.available) {
    return (
      <Shell>
        <p className="text-xs text-text-secondary leading-relaxed">{unavailableLine(data)}</p>
      </Shell>
    );
  }

  const provenance = provenanceView(data);
  const yahoo = yahooView(yahooResult);
  const longQuarter = longQuarterLine(data);

  return (
    <Shell>
      <div className="space-y-1 text-xxs text-text-secondary leading-relaxed">
        {provenance.entityLine && <p>{provenance.entityLine}</p>}
        {provenance.mergeLine && <p>{provenance.mergeLine}</p>}
        {longQuarter && <p>{longQuarter}</p>}
        {yahoo.line && <p className="text-text-tertiary">{yahoo.line}</p>}
      </div>
      {QUARTER_CONCEPTS.map((concept) => (
        <ConceptBlock
          key={concept.key}
          concept={concept}
          rows={conceptRows(data, yahoo.index, concept.key)}
          depth={depthLine(data, concept.key)}
          merged={provenance.merged}
          yahooLoading={yahoo.loading}
          absentNote={yahoo.index?.byConcept?.[concept.key]?.absentNote ?? null}
        />
      ))}
    </Shell>
  );
}

// La colonne Yahoo a ses propres états : sa panne n'enlève que sa colonne.
function yahooView(yahooResult) {
  if (!yahooResult) return { index: null, line: null, loading: false };
  const { data, isLoading, isError } = yahooResult;
  if (isLoading) return { index: null, line: null, loading: true };
  if (isError || !data) {
    return { index: null, line: 'Trimestres Yahoo indisponibles pour le moment : la colonne Yahoo reste vide.', loading: false };
  }
  if (!data.served) {
    return {
      index: null,
      line: data.source
        ? `Trimestres servis par ${data.source}, pas par Yahoo : les lignes appariées ne s'y lisent pas, la colonne reste vide.`
        : 'Aucun trimestre Yahoo servi pour ce ticker.',
      loading: false,
    };
  }
  return { index: data, line: null, loading: false };
}

function Shell({ children }) {
  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-text-primary">
          Trimestres déposés à la SEC (10-Q), à côté de Yahoo
        </h3>
        <p className="text-xxs text-text-tertiary mt-0.5 leading-relaxed">
          Chaque chiffre est celui du 10-Q tel que déposé, avec son tag et sa date de dépôt.
          Ces trimestres ne s'additionnent pas en douze mois : le quatrième trimestre n'est
          déposé dans aucun 10-Q.
        </p>
      </div>
      {children}
    </section>
  );
}

function ConceptBlock({ concept, rows, depth, merged, yahooLoading, absentNote }) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-xs font-semibold text-text-primary">{concept.label}</h4>
      {depth && <p className="text-xxs text-text-tertiary">{depth}</p>}
      {absentNote && (
        <p className="text-xxs text-text-tertiary leading-relaxed">Colonne Yahoo : {absentNote}</p>
      )}
      {concept.note && (
        <p className="text-xxs text-text-tertiary leading-relaxed pl-3 border-l border-border">
          {concept.note}
        </p>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full text-xs min-w-[40rem]">
            <thead>
              <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
                <th className="text-left font-normal py-1.5 pr-3">Trimestre clos le</th>
                <th className="text-right font-normal py-1.5 px-3">10-Q (SEC)</th>
                <th className="text-right font-normal py-1.5 px-3">
                  Yahoo « {concept.yahooLine} »
                </th>
                <th className="text-left font-normal py-1.5 pl-3">Dépôt et recoupement</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.end} className="border-t border-border align-top">
                  <td className="py-2 pr-3 text-text-secondary font-mono font-tabular whitespace-nowrap">
                    {row.endLabel ?? row.end}
                    {row.durationLabel && (
                      <span className="block text-xxs text-text-tertiary font-sans">{row.durationLabel}</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {row.tenqDisplay === null ? (
                      <span className="text-xxs text-text-tertiary leading-relaxed">
                        {row.reasonLabel}
                        {row.filedValueLine && (
                          <span className="block font-mono font-tabular">{row.filedValueLine}</span>
                        )}
                      </span>
                    ) : (
                      <span className="font-mono font-tabular text-text-primary">{row.tenqDisplay}</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {row.yahooDisplay !== null ? (
                      <span className="font-mono font-tabular text-text-secondary">{row.yahooDisplay}</span>
                    ) : (
                      <span className="text-xxs text-text-tertiary">
                        {yahooLoading ? 'chargement…' : (row.yahooNote ?? '—')}
                      </span>
                    )}
                    {row.yahooDateLabel && (
                      <span className="block text-xxs text-text-tertiary">
                        daté du {row.yahooDateLabel} par Yahoo
                      </span>
                    )}
                  </td>
                  <td className="py-2 pl-3 text-xxs text-text-tertiary space-y-0.5">
                    {row.tag && (
                      <div className="font-mono break-all" title="Tag us-gaap déposé">{row.tag}</div>
                    )}
                    {row.filedLine && (
                      <div title={row.accn ? `Accession ${row.accn}` : undefined}>{row.filedLine}</div>
                    )}
                    {row.checkLine && <div>{row.checkLine}</div>}
                    {merged && row.cik && <div>CIK {row.cik}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
