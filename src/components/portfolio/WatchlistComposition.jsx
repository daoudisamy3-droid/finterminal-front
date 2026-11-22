import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExpandableNote } from '../ui';
import { Swatch } from './SectorExposureCard';
import {
  UNCLASSIFIED_STYLE,
  plainNote,
  provenanceNotice,
  sectorCompositionView,
  unclassifiedNotice,
} from '../../utils/sector';
import { useThemeColors } from '../../theme/useThemeColors';

/**
 * La COMPOSITION de la watchlist — combien de TITRES, par secteur.
 *
 * ## Le mot n'est pas « exposition », et la forme non plus
 *
 * Une liste de veille ne porte aucun argent : il n'y a ici ni euro, ni
 * pondération, ni montant. « 37,50 % Technologies de l'information » décrit
 * trois titres sur huit, pas une fraction d'un portefeuille.
 *
 * D'où **des barres, et pas un camembert** : le portefeuille découpe UN euro en
 * parts, et le disque dit exactement cela ; la watchlist empile des titres, et
 * une barre longue de 3 se lit « trois ». Deux disques côte à côte auraient
 * invité à comparer 43,90 % de valeur avec 37,50 % de comptes — les deux
 * nombres les plus faciles à confondre de cet écran. La forme porte donc la
 * distinction autant que le libellé, et la phrase sous le graphe la dit en
 * clair.
 *
 * ## Le front COMPTE, parce que le back ne sert aucun agrégat
 *
 * C'est délibéré côté back : servir un second payload agrégé créerait deux
 * vérités — le tableau et le graphe pourraient diverger d'un rafraîchissement —
 * pour économiser un `reduce`. Le compte se fait donc ici, sur les lignes
 * SERVIES, et il inclut toujours la part non classée.
 *
 * Les lignes comptées sont celles du payload, **avant tri et avant fusion des
 * colonnes payantes** : ni l'ordre d'affichage ni l'arrivée des métriques
 * payantes ne peuvent changer un décompte.
 *
 * ## Elle ne peut NI retarder NI casser le tableau ni le graphe comparatif
 *
 * Zéro appel réseau, zéro hook : elle reçoit la vue que `WatchlistSection` a
 * déjà chargée pour le tableau. Elle n'est donc jamais attendue par quoi que ce
 * soit, et `sectorCompositionView` ne lance jamais — une watchlist vide rend
 * `available: false` avec sa raison.
 *
 * ## `null` est une part comme les autres
 *
 * `6525.T` est `in_universe: true` et n'a pas de secteur : c'est un titre NON
 * CLASSÉ, pas un titre inconnu. Il compte pour 12,5 % des huit titres suivis,
 * ferme la liste, ne se répartit jamais sur les autres — et ne prend aucune
 * couleur de la palette sectorielle.
 */
function CompositionTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null;
  const s = payload[0]?.payload;
  if (!s) return null;
  return (
    <div className="bg-bg-card border border-border rounded-card px-3 py-2 text-xs space-y-1 min-w-[170px]">
      <div className="flex items-center gap-1.5 text-text-primary">
        <Swatch slice={s} />
        {s.label}
      </div>
      <div className="text-text-secondary font-mono font-tabular">
        {s.count} titre{s.count > 1 ? 's' : ''} sur {total} · {s.pctDisplay}
      </div>
    </div>
  );
}

export default function WatchlistComposition({ view }) {
  const theme = useThemeColors();
  const AXIS_COLOR = theme.textTertiary;
  const composition = sectorCompositionView(
    view?.rows,
    view?.sectorClassification
  );

  if (!composition.available) {
    // Une watchlist vide n'est pas une panne : c'est l'état du premier jour, et
    // `WatchlistSection` le dit déjà avec son `EmptyState`. Rien ici.
    return null;
  }

  const { slices, total } = composition;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          {/* COMPOSITION — jamais « exposition ». Le libellé diffère de celui du
              portefeuille parce que l'objet diffère. */}
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Composition sectorielle
          </div>
          <p className="text-xxs text-text-tertiary mt-0.5">
            Nombre de titres suivis par secteur.
          </p>
        </div>
        <span className="text-xxs text-text-tertiary font-mono font-tabular shrink-0">
          {total} titre{total > 1 ? 's' : ''}
        </span>
      </div>

      {/* Une hauteur PAR BARRE, pas une hauteur fixe : quatre secteurs dans une
          boîte dimensionnée pour onze donneraient des barres flottantes, et onze
          dans une boîte pour quatre les écraseraient. */}
      <div style={{ height: slices.length * 26 + 28 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={slices}
            layout="vertical"
            margin={{ top: 0, right: 28, bottom: 0, left: 0 }}
            barCategoryGap={4}
          >
            {/* L'axe compte des TITRES : jamais de décimale, et le domaine va
                jusqu'au nombre total de titres suivis — un axe qui s'arrêterait
                au plus grand secteur ferait lire 3 sur 3 là où c'est 3 sur 8. */}
            <XAxis
              type="number"
              domain={[0, total]}
              allowDecimals={false}
              tick={{ fill: AXIS_COLOR, fontSize: 10 }}
              axisLine={{ stroke: AXIS_COLOR }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={160}
              tick={{ fill: AXIS_COLOR, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<CompositionTooltip total={total} />}
              cursor={{ fill: theme.bgHover }}
            />
            <Bar dataKey="count" isAnimationActive={false} radius={[0, 2, 2, 0]}>
              {slices.map((s) => (
                <Cell
                  key={s.key}
                  fill={s.color}
                  stroke={s.isUnclassified ? UNCLASSIFIED_STYLE.stroke : undefined}
                  strokeDasharray={
                    s.isUnclassified ? UNCLASSIFIED_STYLE.strokeDasharray : undefined
                  }
                />
              ))}
              {/* Le COMPTE est écrit au bout de la barre. Un décompte à 0 ne
                  dessine aucune barre : sans cette étiquette, « aucun titre non
                  classé » et « on n'a pas compté » se ressembleraient. */}
              <LabelList
                dataKey="count"
                position="right"
                fill={AXIS_COLOR}
                fontSize={10}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* LA PHRASE QUI SÉPARE LES DEUX VUES, en clair et pas seulement dans le
          code. Elle est à nous, pas au back : c'est la conséquence de lire cette
          vue à côté de celle du portefeuille, et aucun payload ne la porte. */}
      <p className="text-xxs text-text-tertiary leading-relaxed">
        Cette vue compte des <span className="text-text-secondary">titres</span> et
        ne pondère aucun montant : une watchlist ne porte pas d’argent. Elle ne se
        compare pas à l’exposition sectorielle du portefeuille, qui répartit des
        euros.
      </p>

      {/* La provenance : taxonomie, source et âge de l'instantané — les trois
          servis par `sector_classification`. Un instantané manuel doit montrer
          son âge, comme partout ailleurs dans cette page. */}
      {provenanceNotice(composition.classification) && (
        <p className="text-xxs text-text-tertiary">
          {provenanceNotice(composition.classification)}
        </p>
      )}

      {/* Les titres non classés, NOMMÉS. Aujourd'hui : `6525.T`. */}
      {unclassifiedNotice(composition.unclassified, { unit: 'titre' }) && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {unclassifiedNotice(composition.unclassified, { unit: 'titre' })}
        </p>
      )}

      {/* La phrase du back, VERBATIM et repliée — elle dit que la classification
          est approximée par la communauté et qu'elle n'alimente aucun verdict. */}
      {plainNote(composition.classification.note) && (
        <ExpandableNote
          label="Ce que le back dit de cette classification"
          items={[plainNote(composition.classification.note)]}
          numbered={false}
        />
      )}
    </div>
  );
}
