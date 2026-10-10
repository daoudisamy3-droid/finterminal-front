import { useState } from 'react';
import { ExpandableNote } from '../ui';
import { baseCurrencyLabel } from './labels';

/**
 * « Contribution de chaque ligne au risque » — le bloc `risk_contribution` de
 * `/portfolio/risk` (v7).
 *
 * Rendu seul : toute la logique est dans `utils/riskContribution.js`, que
 * `scripts/check-risk-contribution.mjs` importe dans node. Ce composant ne
 * calcule rien et ne formate rien — il reçoit des textes déjà faits.
 *
 * ## CE QUE CET ÉCRAN DOIT EMPÊCHER, ET COMMENT IL S'Y PREND
 *
 * Les deux axes servis — par LIGNE et par SYMBOLE DE COTATION — valent chacun
 * 100 % du MÊME risque. Les afficher en deux colonnes voisines inviterait à
 * les additionner, et ce faux est précisément ce que le second axe existe pour
 * éviter. **Les deux axes sont donc EXCLUSIFS** : un sélecteur, un seul axe
 * rendu à la fois, et chaque axe porte sa propre phrase de total. On ne peut
 * pas additionner deux colonnes qui ne sont jamais à l'écran ensemble.
 *
 * **Et la concentration reste visible sur l'axe par LIGNE**, qui est celui où
 * elle se cache : un bandeau nomme les lignes qui partagent un symbole, avec
 * la part de chacune et celle du groupe, et les segments de ces lignes sont
 * CONTIGUS et teintés à part dans la barre. Un lecteur qui trie par poids ne
 * verrait rien — deux lignes de ~11,6 % de poids portent ensemble le tiers du
 * risque du bloc.
 *
 * ## AUCUN JUGEMENT
 *
 * Une part de risque élevée n'est ni bonne ni mauvaise, et ce n'est pas une
 * « surexposition ». Pas de teinte sémantique, pas de flèche, pas de
 * `TrendBadge`, pas de seuil : une seule teinte non sémantique
 * (`semantic-info`) pour les lignes seules, une autre (`semantic-premium`)
 * pour les lignes groupées — la seconde dit « même symbole », pas « attention ».
 * `check:risk-contribution` le vérifie mécaniquement.
 */
export default function RiskContributionCard({ view }) {
  const [axisKey, setAxisKey] = useState('line');
  if (!view) return null;

  const axis = view.axes.find((a) => a.key === axisKey) ?? view.axes[0];
  const currency = baseCurrencyLabel(view.currency);

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border space-y-1">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h4 className="text-sm font-semibold text-text-primary">
            Contribution de chaque ligne au risque
          </h4>
          <span className="text-xxs text-text-tertiary">
            {view.method ?? '—'}
            {view.measuredOn ? ` · ${view.measuredOn}` : ''}
            {currency ? ` · mesurée en ${currency}` : ''}
          </span>
        </div>
        {/* LA PHRASE QUI TIENT TOUT L'ÉCRAN, et elle est là avant le premier
            chiffre : le poids d'une ligne et sa part de risque sont deux
            grandeurs différentes, et c'est l'écart entre les deux qui fait
            exister ce bloc. */}
        <p className="text-xxs text-text-tertiary leading-relaxed max-w-3xl">
          La part de risque d’une ligne n’est pas son poids : elle dépend aussi de
          sa volatilité et de sa corrélation aux autres. Les deux axes ci-dessous
          découpent le <strong>même</strong> risque et valent chacun 100 % —
          <strong> ils ne s’additionnent jamais entre eux</strong>.
        </p>
      </div>

      <div className="p-4 space-y-4">
        {view.state === 'degraded' ? (
          <p className="text-xs text-text-secondary">
            {view.reason ?? 'Décomposition indisponible pour une raison que cet écran ne sait pas nommer.'}
          </p>
        ) : null}

        <SharedQuoteBanner groups={view.sharedGroups} comparison={view.comparison} base={view.baseCurrency} account={view.currency} />

        {/* LE SÉLECTEUR D'AXE. Deux onglets, jamais deux colonnes. */}
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Axe de découpage du risque">
          {view.axes.map((a) => {
            const active = a.key === axis.key;
            return (
              <button
                key={a.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAxisKey(a.key)}
                className={`h-7 px-3 rounded-btn text-xs border transition-colors ${
                  active
                    ? 'border-border-hover bg-bg-hover text-text-primary'
                    : 'border-border text-text-secondary hover:text-text-primary'
                }`}
              >
                {a.label}
              </button>
            );
          })}
          <span className="text-xxs text-text-tertiary ml-1">
            un axe à la fois : chacun vaut 100 % du même risque
          </span>
        </div>

        <ShareBar axis={axis} />

        {axis.key === 'line' ? <LineTable axis={axis} /> : <QuoteTable axis={axis} />}

        <Recomposition recomposition={view.recomposition} />
        <Conditioning conditioning={view.conditioning} />

        {view.note && (
          <ExpandableNote
            label="La note du back sur cette décomposition"
            items={[view.note]}
            numbered={false}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Le bandeau des symboles PARTAGÉS — ce que l'axe par ligne ne montre pas.
 *
 * Il n'existe que quand le back sert `lines_sharing_a_quote_ticker` non vide.
 * Un bandeau permanent qui dirait « aucun doublon » finirait par ne plus être
 * lu, et il n'y a rien à annoncer quand chaque ligne est son propre
 * sous-jacent.
 *
 * Les parts citées sont celles du MÊME axe (par ligne) et celle du groupe sur
 * l'autre axe : à l'intérieur d'un axe, les parts s'additionnent bien. C'est
 * ENTRE les deux axes que la somme n'a pas de sens, et c'est pour ça que les
 * deux ne sont jamais rendus ensemble.
 */
function SharedQuoteBanner({ groups, comparison, base, account }) {
  if (!groups || groups.length === 0) return null;
  const baseLabel = baseCurrencyLabel(base);
  const accountLabel = baseCurrencyLabel(account);

  return (
    <div className="border border-border rounded-card bg-bg px-3 py-2.5 space-y-2">
      {groups.map((group) => {
        const other = comparison?.find((c) => c.key === group.key) ?? null;
        return (
          <div key={group.key} className="space-y-1">
            <p className="text-xs text-text-primary leading-relaxed">
              <span className="font-mono font-tabular">{group.tickersText}</span> sont{' '}
              {group.linesText} lignes d’un <strong>seul symbole de cotation</strong> (
              <span className="font-mono font-tabular">{group.quote}</span>), donc un seul
              sous-jacent.
            </p>
            <p className="text-xxs text-text-secondary leading-relaxed">
              Par ligne, elles portent{' '}
              {group.members.map((member, index) => (
                <span key={member.key}>
                  {index > 0 ? ' et ' : ''}
                  <span className="font-mono font-tabular text-text-primary">
                    {member.shareText}
                  </span>{' '}
                  du risque (poids{' '}
                  <span className="font-mono font-tabular">{member.weightText}</span>)
                  {member.reason ? ` — ${member.reason}` : ''}
                </span>
              ))}
              . Par symbole, elles n’en font qu’une, à{' '}
              <span className="font-mono font-tabular text-text-primary">
                {group.groupShareText}
              </span>{' '}
              pour un poids de{' '}
              <span className="font-mono font-tabular">{group.groupWeightText}</span>.
              {group.groupReason ? ` ${group.groupReason}` : ''}
            </p>
            {/* LA DEVISE DE MESURE DÉPLACE CETTE PART, et le payload sert les
                deux blocs : l'écart se lit au lieu d'être deviné. Aucun écart
                n'est calculé ici — deux chiffres servis, chacun avec sa
                devise. */}
            {other && accountLabel && baseLabel && accountLabel !== baseLabel && (
              <p className="text-xxs text-text-tertiary leading-relaxed">
                Mesurée en {baseLabel}, la part de ce symbole vaut{' '}
                <span className="font-mono font-tabular">{other.baseShareText}</span> au lieu
                de{' '}
                <span className="font-mono font-tabular">{other.accountShareText}</span> en{' '}
                {accountLabel} : la devise de mesure déplace le découpage, les deux blocs sont
                servis, celui affiché ici est celui du compte.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * LA BARRE DES PARTS — et son refus de se dessiner.
 *
 * Les largeurs sont posées par `flexGrow` sur les parts SERVIES : aucun
 * pourcentage n'est calculé, et une part nulle produit un segment de largeur
 * nulle (règle de front #70). Trois conditions servies autorisent la barre,
 * `barDrawable` les porte, et son refus est une PHRASE — pas une barre
 * approximative. `flexGrow` remplit toujours son conteneur : dessiner des
 * parts qui ne ferment pas étirerait les survivantes jusqu'à 100 % d'un total
 * amputé, et une largeur négative serait ignorée en silence.
 */
function ShareBar({ axis }) {
  if (!axis.barDrawable) {
    return (
      <p className="text-xxs text-text-secondary leading-relaxed border border-border rounded-card bg-bg px-3 py-2">
        {axis.barRefusalReason}
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex h-5 w-full rounded-btn overflow-hidden border border-border">
        {axis.rows.map((row) => (
          <div
            key={row.key}
            className={`h-full border-r border-bg last:border-r-0 ${
              row.grouped ? 'bg-semantic-premium' : 'bg-semantic-info'
            }`}
            style={{ flexGrow: row.share }}
            title={`${row.key} : ${row.shareText} du risque du bloc`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xxs text-text-tertiary">
        <LegendItem label="une ligne, un symbole de cotation">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-semantic-info align-middle" />
        </LegendItem>
        {axis.rows.some((row) => row.grouped) && (
          <LegendItem label="lignes partageant un symbole de cotation">
            <span className="inline-block h-2.5 w-4 rounded-sm bg-semantic-premium align-middle" />
          </LegendItem>
        )}
        <span>
          largeurs posées sur les parts servies, dans l’ordre décroissant, lignes d’un même
          symbole côte à côte
        </span>
      </div>
    </div>
  );
}

function LegendItem({ label, children }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      {label}
    </span>
  );
}

function HeadCell({ children, align = 'right' }) {
  return (
    <th
      className={`px-2 py-1.5 text-xxs uppercase tracking-wider text-text-tertiary font-medium ${
        align === 'left' ? 'text-left' : 'text-right'
      }`}
    >
      {children}
    </th>
  );
}

function Num({ children }) {
  return (
    <td className="px-2 py-1.5 text-right font-mono font-tabular text-xs text-text-primary">
      {children}
    </td>
  );
}

/** L'axe par LIGNE : les mêmes clés que `weights`, une ligne du portefeuille. */
function LineTable({ axis }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            <HeadCell align="left">Ligne</HeadCell>
            <HeadCell>Poids</HeadCell>
            <HeadCell>Volatilité / j</HeadCell>
            <HeadCell>Marginale / j</HeadCell>
            <HeadCell>Contribution / j</HeadCell>
            <HeadCell>Part du risque</HeadCell>
          </tr>
        </thead>
        <tbody>
          {axis.rows.map((row) => (
            <tr key={row.key} className="border-b border-border last:border-b-0">
              <td className="px-2 py-1.5 text-left">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-sm shrink-0 ${
                      row.grouped ? 'bg-semantic-premium' : 'bg-semantic-info'
                    }`}
                  />
                  <span className="font-mono font-tabular text-xs text-text-primary">
                    {row.ticker}
                  </span>
                  {row.grouped && (
                    <span className="text-xxs text-text-tertiary">
                      symbole {row.quote}
                    </span>
                  )}
                </div>
                {row.reason && (
                  <p className="text-xxs text-text-tertiary leading-relaxed mt-0.5">
                    {row.reason}
                  </p>
                )}
              </td>
              <Num>{row.weightText}</Num>
              <Num>{row.volatilityText}</Num>
              <Num>{row.marginalText}</Num>
              <Num>{row.contributionText}</Num>
              <Num>{row.shareText}</Num>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xxs text-text-tertiary leading-relaxed mt-2">
        « Marginale » est la variation de volatilité du portefeuille par unité de poids de
        la ligne ; « contribution » est cette marginale multipliée par le poids. Les deux
        sont en points de pourcentage de volatilité <strong>quotidienne</strong>. Aucune
        ligne n’est annualisée ici.
      </p>
    </div>
  );
}

/** L'axe par SYMBOLE DE COTATION : un sous-jacent, une ligne, quoi qu'il y ait au-dessus. */
function QuoteTable({ axis }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border">
            <HeadCell align="left">Symbole de cotation</HeadCell>
            <HeadCell>Lignes</HeadCell>
            <HeadCell>Poids</HeadCell>
            <HeadCell>Marginale / j</HeadCell>
            <HeadCell>Contribution / j</HeadCell>
            <HeadCell>Part du risque</HeadCell>
          </tr>
        </thead>
        <tbody>
          {axis.rows.map((row) => (
            <tr key={row.key} className="border-b border-border last:border-b-0">
              <td className="px-2 py-1.5 text-left">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-sm shrink-0 ${
                      row.grouped ? 'bg-semantic-premium' : 'bg-semantic-info'
                    }`}
                  />
                  <span className="font-mono font-tabular text-xs text-text-primary">
                    {row.quote}
                  </span>
                </div>
                {row.grouped && (
                  <p className="text-xxs text-text-tertiary mt-0.5">{row.tickersText}</p>
                )}
                {row.reason && (
                  <p className="text-xxs text-text-tertiary leading-relaxed mt-0.5">
                    {row.reason}
                  </p>
                )}
              </td>
              <Num>{row.linesText}</Num>
              <Num>{row.weightText}</Num>
              <Num>{row.marginalText}</Num>
              <Num>{row.contributionText}</Num>
              <Num>{row.shareText}</Num>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xxs text-text-tertiary leading-relaxed mt-2">
        Cet axe additionne les lignes qui cotent sous le même symbole. La fusion ne déplace
        aucun chiffre : une somme pondérée est linéaire, donc fusionner deux colonnes
        identiques laisse la volatilité du bloc inchangée. Il ne corrige rien, il rend
        visible.
      </p>
    </div>
  );
}

/**
 * LA RECOMPOSITION — servie comme un CHAMP, pas comme une promesse.
 *
 * Toujours affichée, y compris quand elle ferme : c'est elle qui dit que les
 * parts du dessus sont celles de la volatilité servie et pas d'une seconde
 * estimation. L'écart est en point de pourcentage quotidien, la tolérance est
 * RELATIVE — deux unités, donc deux chiffres, jamais comparés entre eux.
 */
function Recomposition({ recomposition: r }) {
  return (
    <div className="text-xxs text-text-tertiary leading-relaxed space-y-1 border-t border-border pt-3">
      <p>
        Somme des contributions{' '}
        <span className="font-mono font-tabular text-text-secondary">{r.sumText}</span> contre
        volatilité quotidienne servie{' '}
        <span className="font-mono font-tabular text-text-secondary">{r.servedText}</span> :
        écart{' '}
        <span className="font-mono font-tabular text-text-secondary">{r.gapText}</span> point,
        soit{' '}
        <span className="font-mono font-tabular text-text-secondary">{r.gapRelativeText}</span>{' '}
        en relatif, pour une tolérance servie de{' '}
        <span className="font-mono font-tabular text-text-secondary">{r.toleranceText}</span>.
      </p>
      <p>
        {r.withinTolerance === true
          ? 'La décomposition recompose la volatilité du bloc dans la tolérance servie : les parts ci-dessus découpent bien ce chiffre-là.'
          : r.withinTolerance === false
            ? 'La décomposition ne recompose pas la volatilité du bloc dans la tolérance servie : les parts ci-dessus ne découpent pas exactement ce chiffre.'
            : 'La recomposition n’est pas servie pour ce bloc.'}{' '}
        Somme des parts{' '}
        <span className="font-mono font-tabular text-text-secondary">{r.sumShareText}</span>,
        écart{' '}
        <span className="font-mono font-tabular text-text-secondary">{r.sumShareGapText}</span>.
      </p>
    </div>
  );
}

/**
 * LE CONDITIONNEMENT — le RANG, et ce qu'il mesure. Jamais une exception.
 *
 * Mesuré côté back : `np.linalg.inv` lève sur une machine et pas sur l'autre
 * face à la MÊME dégénérescence. C'est donc le rang qui est servi, et cet
 * écran dit ce qu'il mesure plutôt que de poser un nombre nu.
 */
function Conditioning({ conditioning: c }) {
  return (
    <div className="text-xxs text-text-tertiary leading-relaxed space-y-1">
      {c.missing ? (
        <p>
          Rang de la matrice de covariance :{' '}
          <span className="font-mono font-tabular text-text-secondary">{c.rankText}</span>
          {c.reason ? ` — ${c.reason}` : ''}
        </p>
      ) : (
        <>
          <p>
            Rang de la matrice de covariance :{' '}
            <span className="font-mono font-tabular text-text-secondary">{c.rankText}</span>{' '}
            sur{' '}
            <span className="font-mono font-tabular text-text-secondary">{c.linesText}</span>{' '}
            lignes entrées dans la matrice. Le rang compte les directions de risque
            linéairement indépendantes : il est inférieur au nombre de lignes quand deux
            colonnes sont identiques, et la matrice est alors singulière.
          </p>
          {c.explainedBySharedQuote && (
            <p>
              Ici, deux lignes portent le même sous-jacent, donc deux colonnes identiques.
              La décomposition n’inverse aucune matrice : c’est ce rang qui est lu à chaque
              appel, jamais une exception d’inversion — la même dégénérescence fait lever
              une machine et pas une autre.
            </p>
          )}
          <p>
            Valeurs propres extrêmes servies :{' '}
            <span className="font-mono font-tabular text-text-secondary">{c.smallestText}</span>{' '}
            et{' '}
            <span className="font-mono font-tabular text-text-secondary">{c.largestText}</span>.
            La plus petite est servie avec son signe, négatif compris : une covariance
            empirique de rang incomplet n’est pas semi-définie positive en flottant.
          </p>
        </>
      )}
    </div>
  );
}
