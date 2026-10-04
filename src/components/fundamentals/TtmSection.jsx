/**
 * Agrégat glissant (TTM) — et LA PREUVE DE SA FENÊTRE, à côté de chaque chiffre.
 *
 * Rendu seul : toute la logique vit dans `src/utils/tickerTtm.js`, vérifiée par
 * `npm run check:ttm`.
 *
 * ---
 * CE QUE CET ÉCRAN EXISTE POUR MONTRER
 * ---
 *
 * La source sert douze mois de chiffres sans jamais déclarer la durée qu'ils
 * couvrent. Le back la vérifie poste par poste et sert le résultat ; **cet
 * écran est la seule chose qui rend ce résultat visible.**
 *
 * Le couple contre lequel la mise en page a été dessinée :
 *
 *   AAPL   16 fenêtres démontrées sur 19 concepts demandés. La barre de
 *          couverture est presque entièrement PLEINE.
 *   RIO.L  ZÉRO fenêtre démontrée. La barre n'a **aucun segment plein** : elle
 *          est hachurée sur la part servie et vide sur le reste.
 *
 * La barre est posée AVANT le tableau et sur toute sa largeur : on ne peut pas
 * atteindre un chiffre sans l'avoir traversée. Une hachure se lit comme une
 * absence, pas comme une donnée — même grammaire que la barre de couverture du
 * sous-onglet Benchmark et que la tranche non classée du camembert sectoriel.
 *
 * ---
 * AUCUN VERDICT, AUCUNE COULEUR SÉMANTIQUE, AUCUNE FLÈCHE
 * ---
 *
 * Une fenêtre non démontrée n'est pas une mauvaise nouvelle : c'est une mesure
 * que le dépôt n'a pas. Les statuts ne sont donc jamais peints en rouge ou en
 * vert — ils sont NOMMÉS. Le seul contraste employé est celui du plein contre
 * la hachure, qui dit « démontré » contre « non démontré » et rien d'autre.
 * `check:ttm` grep les mots de jugement, `semantic-positive`/`negative`, les
 * flèches de tendance et tout hexadécimal dans ces fichiers.
 *
 * ---
 * AUCUNE ARITHMÉTIQUE
 * ---
 *
 * Les largeurs des trois segments sont posées par `flexGrow` sur les COMPTEURS
 * servis, pas par un pourcentage calculé ici. Aucun montant n'est multiplié par
 * quoi que ce soit, et surtout pas par le facteur de sous-unité : un facteur de
 * sous-unité n'est pas un taux de change.
 */

import { useState } from 'react';

import { DataUnavailable, LoadingSkeleton } from '../ui';
import {
  conceptRows,
  coverageView,
  currencyView,
  periodEndLine,
} from '../../utils/tickerTtm';
import { AGGREGATION_LABELS } from './ttmLabels';

export default function TtmSection({ result }) {
  const { data, isLoading, isError } = result;

  // Les quatre états du dépôt, dans l'ordre imposé par `CLAUDE.md`. Le
  // cinquième — `absent` — vient AVANT l'erreur : une cotation dont la source
  // ne sert aucune valeur n'est pas un incident, et l'annoncer comme tel
  // dirait au lecteur de retenter quelque chose qui ne changera pas.
  if (isLoading) return <LoadingSkeleton className="h-64" />;
  if (data?.absent === true) {
    return (
      <Shell>
        <p className="text-xs text-text-secondary leading-relaxed">
          La source ne sert aucun agrégat glissant pour cette cotation. Mesuré
          côté back : un fonds indiciel, un indice, une paire de devises et un
          symbole inconnu sont indiscernables sur ces deux attributs — ils
          rendent tous un cadre vide.
        </p>
        {data.detail && (
          <p className="text-xxs text-text-tertiary mt-2">{data.detail}</p>
        )}
      </Shell>
    );
  }
  if (isError || !data) {
    return <DataUnavailable reason="Agrégat glissant indisponible pour ce ticker" />;
  }

  const coverage = coverageView(data);
  const currency = currencyView(data);
  const rows = conceptRows(data);
  const periodLine = periodEndLine(data);

  return (
    <Shell>
      <div className="space-y-4">
        {/* L'ARRÊTÉ ET LES DEUX DEVISES. La devise de PUBLICATION est l'unité
            des montants ; celle de COTATION est autre chose, et sur RIO.L les
            deux diffèrent. Elles sont donc nommées séparément, jamais
            fusionnées en une seule étiquette. */}
        <div className="space-y-1">
          {periodLine && (
            <p className="text-xs text-text-secondary">{periodLine}</p>
          )}
          {currency && <CurrencyLines currency={currency} />}
        </div>

        {coverage && <CoverageBar coverage={coverage} />}

        <ConceptTable rows={rows} />
      </div>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-text-primary">
          Agrégat glissant — douze derniers mois
        </h3>
        <p className="text-xxs text-text-tertiary mt-0.5 leading-relaxed">
          La source ne déclare pas la durée que couvre cette colonne. Chaque
          chiffre porte donc le statut de sa fenêtre : démontrée depuis les
          périodes publiées, ou invérifiable, et pour quelle raison.
        </p>
      </div>
      {children}
    </section>
  );
}

/**
 * Les deux devises, et la relation entre elles quand il y en a une à dire.
 *
 * `same` ne rend aucune phrase (une identité n'enseigne rien) mais la devise de
 * publication reste affichée : c'est l'unité des montants du tableau.
 */
function CurrencyLines({ currency }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xxs">
      {currency.reportingCurrency && (
        <span className="text-text-secondary">
          Comptes publiés en{' '}
          <span className="font-mono font-tabular text-text-primary">
            {currency.reportingCurrency}
          </span>
        </span>
      )}
      {currency.quoteCurrency && (
        <span className="text-text-secondary">
          Cotation en{' '}
          <span className="font-mono font-tabular text-text-primary">
            {currency.quoteCurrency}
          </span>
        </span>
      )}
      {currency.relationLine && (
        <span className="text-text-tertiary basis-full leading-relaxed">
          {currency.relationLine}
        </span>
      )}
    </div>
  );
}

/**
 * LA BARRE DE COUVERTURE — TOUJOURS AFFICHÉE, PAS SEULEMENT QUAND ÇA MANQUE.
 *
 * Trois segments sur les 19 concepts demandés :
 *
 *   PLEIN     la fenêtre est démontrée ;
 *   HACHURÉ   la valeur est servie et sa fenêtre ne l'est pas — une hachure est
 *             une absence de preuve, pas une donnée ;
 *   VIDE      la source ne sert pas le concept.
 *
 * `flexGrow` porte les compteurs servis : aucun pourcentage n'est calculé ici,
 * et un compteur à zéro produit un segment de largeur nulle. C'est ce qui fait
 * que la barre de `RIO.L` n'a littéralement aucun pixel plein.
 */
function CoverageBar({ coverage }) {
  return (
    <div className="space-y-1.5">
      <div className="flex h-5 w-full rounded-btn overflow-hidden border border-border">
        <div
          className="bg-semantic-info h-full"
          style={{ flexGrow: coverage.verified }}
          title={`Fenêtre démontrée : ${coverage.verified} concepts sur ${coverage.requested}`}
        />
        {/* Les hachures sont tirées de `currentColor`, donc du token posé juste
            à côté : aucune couleur n'est écrite en dur, et la teinte suit le
            thème clair comme le sombre. */}
        <div
          className="h-full bg-bg-hover text-border-hover"
          style={{
            flexGrow: coverage.unverifiable,
            backgroundImage:
              'repeating-linear-gradient(135deg, transparent 0 4px, currentColor 4px 6px)',
          }}
          title={`Valeur servie, fenêtre NON démontrée : ${coverage.unverifiable} concepts sur ${coverage.requested}`}
        />
        <div
          className="h-full bg-bg-hover"
          style={{ flexGrow: coverage.noValue }}
          title={`Concept non servi par la source : ${coverage.noValue} sur ${coverage.requested}`}
        />
      </div>

      <p className="text-xs text-text-primary font-medium">{coverage.headline}</p>
      <p className="text-xxs text-text-secondary leading-relaxed">
        {coverage.detailLine}
      </p>

      {/* La légende nomme les trois segments. Sans elle, une hachure se
          devinerait au survol seulement. */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xxs text-text-tertiary">
        <LegendItem label="fenêtre démontrée">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-semantic-info align-middle" />
        </LegendItem>
        <LegendItem label="valeur servie, fenêtre non démontrée">
          <span
            className="inline-block h-2.5 w-4 rounded-sm bg-bg-hover text-border-hover align-middle border border-border"
            style={{
              backgroundImage:
                'repeating-linear-gradient(135deg, transparent 0 3px, currentColor 3px 4px)',
            }}
          />
        </LegendItem>
        <LegendItem label="concept non servi">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-bg-hover align-middle border border-border" />
        </LegendItem>
      </div>

      {/* Les notes du back, VERBATIM. Sur une cotation sans aucune fenêtre
          vérifiable, l'une d'elles dit exactement cela — et c'est le back qui
          la sert, pas l'écran qui la déduit. */}
      {coverage.notes.length > 0 && (
        <ul className="space-y-1 pt-1">
          {coverage.notes.map((note) => (
            <li
              key={note}
              className="text-xxs text-text-tertiary leading-relaxed pl-3 border-l border-border"
            >
              {note}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LegendItem({ children, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      {label}
    </span>
  );
}

/**
 * LE TABLEAU — UN CHIFFRE, ET SON STATUT DE FENÊTRE SUR LA MÊME LIGNE.
 *
 * Jamais l'un sans l'autre, et le statut n'est pas en note de bas de page : il
 * est dans la cellule voisine. Un `null` porte sa raison traduite à la place du
 * chiffre — jamais un `0`, jamais un tiret nu.
 *
 * Sur mobile le tableau défile horizontalement dans son propre conteneur,
 * plutôt que de pousser la page : vérifié à 400 px.
 */
function ConceptTable({ rows }) {
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-xs min-w-[34rem]">
        <thead>
          <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
            <th className="text-left font-normal py-1.5 pr-3">Poste</th>
            <th className="text-right font-normal py-1.5 px-3">
              Douze mois glissants
            </th>
            <th className="text-left font-normal py-1.5 pl-3">
              Fenêtre de douze mois
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <ConceptRow key={row.key} row={row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConceptRow({ row }) {
  const [open, setOpen] = useState(false);
  const w = row.window;
  // Un statut que la table ne connaît pas ne rend aucun libellé : il n'emprunte
  // pas celui du chemin heureux et il n'affiche pas la clé machine.
  const hasStatus = w.statusChip !== null;

  return (
    <>
      <tr className="border-t border-border align-top">
        <td className="py-2 pr-3 text-text-secondary">{row.label}</td>

        <td className="py-2 px-3 text-right">
          {row.valueDisplay === null ? (
            // AUCUN TIRET NU. La raison servie prend la place du chiffre.
            <span className="text-xxs text-text-tertiary leading-relaxed">
              {row.reasonLabel}
            </span>
          ) : (
            <span className="font-mono font-tabular text-text-primary">
              {row.valueDisplay}
            </span>
          )}
        </td>

        <td className="py-2 pl-3">
          <div className="space-y-1">
            {/* LE STATUT, COLLÉ AU CHIFFRE. Plein quand la fenêtre est
                démontrée, hachuré quand elle ne l'est pas : la même grammaire
                que la barre au-dessus, pour que les deux se lisent ensemble. */}
            {hasStatus && (
              <span
                className={`inline-block text-xxs px-1.5 py-0.5 rounded-btn border border-border ${
                  w.proven
                    ? 'bg-semantic-info text-text-primary'
                    : 'bg-bg-hover text-text-secondary'
                }`}
                style={
                  w.proven
                    ? undefined
                    : {
                        backgroundImage:
                          'repeating-linear-gradient(135deg, transparent 0 5px, currentColor 5px 6px)',
                      }
                }
                title={w.statusLabel ?? undefined}
              >
                {w.statusChip}
              </span>
            )}
            <div className="text-xxs text-text-tertiary">{w.durationLine}</div>
            {/* L'OPÉRATION DE RECOMPOSITION, SUR CHAQUE LIGNE. Elle vaut trois
                choses différentes, et un `not_additive` ne doit jamais se lire
                comme une somme. */}
            {w.aggregationLabel && (
              <div className="text-xxs text-text-tertiary">
                Recomposition : {w.aggregationLabel}
              </div>
            )}
            {row.annualLine && (
              <div className="text-xxs text-text-secondary leading-relaxed">
                {row.annualLine}
              </div>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="text-xxs text-text-tertiary underline underline-offset-2 hover:text-text-secondary"
            >
              {open ? 'Masquer le détail de la fenêtre' : 'Détail de la fenêtre'}
            </button>
          </div>
        </td>
      </tr>

      {open && (
        <tr className="border-t border-border bg-bg-hover">
          <td colSpan={3} className="py-2 px-3">
            <div className="space-y-1 text-xxs text-text-secondary leading-relaxed">
              {w.statusLabel && <p>{w.statusLabel}</p>}
              {w.aggregation && AGGREGATION_LABELS[w.aggregation] && (
                <p className="text-text-tertiary">
                  {AGGREGATION_LABELS[w.aggregation].note}
                </p>
              )}
              {w.periodsLine && <p>{w.periodsLine}</p>}
              {w.missingLine && <p>{w.missingLine}</p>}
              {w.divergenceLine && <p>{w.divergenceLine}</p>}
              {w.latestInterimEnd && (
                <p className="text-text-tertiary">
                  Dernière période intermédiaire connue : {w.latestInterimEnd}
                </p>
              )}
              {row.tagUsed && (
                <p className="text-text-tertiary">
                  Ligne servie par la source : « {row.tagUsed} »
                </p>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
