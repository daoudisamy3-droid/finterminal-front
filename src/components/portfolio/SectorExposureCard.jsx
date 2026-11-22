import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ExpandableNote } from '../ui';
import {
  UNCLASSIFIED_STYLE,
  plainNote,
  provenanceNotice,
  sectorExposureView,
  unclassifiedNotice,
  unpricedNotice,
} from '../../utils/sector';
import { formatCurrency } from '../../utils/format';
import { useThemeColors } from '../../theme/useThemeColors';

/**
 * L'EXPOSITION sectorielle du portefeuille — combien d'ARGENT, par secteur.
 *
 * Le mot est réservé à cet écran. La watchlist a une COMPOSITION, qui compte des
 * titres et ne porte aucun montant ; les deux chiffres ne se comparent pas.
 *
 * ## Elle ne peut NI retarder NI casser le reste de la page
 *
 * Zéro appel réseau : le bloc `totals.sector_exposure` voyage dans le payload de
 * `/portfolio/summary` que la page a DÉJÀ chargé. Il n'y a donc pas de second
 * hook, pas de second état de chargement, et rien à attendre — l'inverse du
 * choix fait pour `RiskSection` ou `WatchlistChart`, qui ont leur propre
 * endpoint et doivent donc porter leurs propres états.
 *
 * Et elle ne peut pas casser : `sectorExposureView` ne lance jamais, un bloc
 * absent ou sans dénominateur rend `available: false` avec sa raison, et la
 * carte affiche cette raison à la place du graphe. Une forme antérieure à v11
 * n'y produit rien d'autre qu'une phrase.
 *
 * ## AUCUN verdict
 *
 * 43,90 % en Technologies de l'information est un CONSTAT. Pas de seuil, pas de
 * teinte d'alerte, pas de « trop concentré » : la couleur d'une tranche vient de
 * son NOM, jamais de sa taille. Et aucun HHI sectoriel n'est calculé ici — le
 * back n'en sert pas, par décision écrite.
 *
 * ## La part NON CLASSÉE, même à 0 %
 *
 * Elle est dessinée et légendée telle quelle, jamais répartie sur les autres et
 * jamais retirée du total. Aujourd'hui elle vaut 0,00 € : c'est un ZÉRO MESURÉ,
 * et l'afficher est ce qui fera remarquer le jour où il cessera de l'être. Elle
 * ne prend aucune couleur de la palette sectorielle — teinte neutre, contour
 * discontinu.
 */
function ExposureTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const s = payload[0]?.payload;
  if (!s) return null;
  return (
    <div className="bg-bg-card border border-border rounded-card px-3 py-2 text-xs space-y-1 min-w-[180px]">
      <div className="flex items-center gap-1.5 text-text-primary">
        <Swatch slice={s} />
        {s.label}
      </div>
      <div className="text-text-secondary font-mono font-tabular">
        {s.valueDisplay} · {s.pctDisplay}
      </div>
      <div className="text-xxs text-text-tertiary">
        {s.lines} ligne{s.lines > 1 ? 's' : ''}
      </div>
    </div>
  );
}

/**
 * Le carré de légende. Celui de la part non classée est CREUX et pointillé.
 *
 * C'est la différence visuelle qui dit qu'elle n'est pas le douzième secteur :
 * les onze ont un aplat uni, elle a un contour.
 */
export function Swatch({ slice }) {
  if (slice.isUnclassified) {
    return (
      <span
        className="inline-block w-2.5 h-2.5 shrink-0 rounded-sm"
        style={{
          backgroundColor: UNCLASSIFIED_STYLE.fill,
          border: `1px dashed ${UNCLASSIFIED_STYLE.stroke}`,
        }}
      />
    );
  }
  return (
    <span
      className="inline-block w-2.5 h-2.5 shrink-0 rounded-sm"
      style={{ backgroundColor: slice.color }}
    />
  );
}

export default function SectorExposureCard({ totals }) {
  const theme = useThemeColors();
  const view = sectorExposureView(totals);

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          {/* Le mot EXPOSITION, et la pondération dans la même phrase : un
              lecteur qui verra la COMPOSITION de la watchlist doit pouvoir
              nommer la différence sans ouvrir le code. */}
          <div className="text-xxs uppercase tracking-wider text-text-tertiary">
            Exposition sectorielle
          </div>
          <p className="text-xxs text-text-tertiary mt-0.5">
            Parts pondérées par la valeur de marché.
          </p>
        </div>
        {view.totalEur !== null && view.totalEur !== undefined && (
          <span className="text-xxs text-text-tertiary font-mono font-tabular shrink-0">
            base {formatCurrency(view.totalEur, 'EUR')}
          </span>
        )}
      </div>

      {!view.available ? (
        // Ni squelette ni erreur : une INDISPONIBILITÉ NOMMÉE. Aucune de ses
        // trois causes n'est une panne, et aucune ne se corrige en réessayant.
        <p className="text-xs text-text-secondary">
          Répartition sectorielle indisponible — {view.reason}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                {/* `dataKey="pct"` : la géométrie est EXACTEMENT la part servie
                    par le back, jamais une part recalculée depuis les montants.
                    Une tranche à 0 ne dessine rien — et sa ligne de légende
                    l'annonce quand même. */}
                <Pie
                  data={view.slices}
                  dataKey="pct"
                  nameKey="label"
                  innerRadius={48}
                  outerRadius={80}
                  paddingAngle={1}
                  isAnimationActive={false}
                >
                  {view.slices.map((s) => (
                    <Cell
                      key={s.key}
                      fill={s.color}
                      stroke={
                        // Le liseré entre deux parts est le fond de carte du thème.
                        s.isUnclassified ? UNCLASSIFIED_STYLE.stroke : theme.bgCard
                      }
                      strokeWidth={1}
                      strokeDasharray={
                        s.isUnclassified
                          ? UNCLASSIFIED_STYLE.strokeDasharray
                          : undefined
                      }
                    />
                  ))}
                </Pie>
                <Tooltip content={<ExposureTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* La légende porte le MONTANT et le POURCENTAGE, tous deux lisibles,
              plus le nombre de lignes. C'est ce compte qui explique l'écart avec
              la concentration par ligne : trois lignes dans un seul secteur. */}
          <ul className="space-y-1">
            {view.slices.map((s) => (
              <li
                key={s.key}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <Swatch slice={s} />
                  <span
                    className={`truncate ${
                      s.isUnclassified ? 'text-text-tertiary' : 'text-text-secondary'
                    }`}
                  >
                    {s.label}
                  </span>
                  <span className="text-xxs text-text-tertiary shrink-0">
                    {s.lines} ligne{s.lines > 1 ? 's' : ''}
                  </span>
                </span>
                <span className="font-mono font-tabular text-text-primary shrink-0">
                  {s.valueDisplay}
                  <span className="text-text-tertiary ml-2">{s.pctDisplay}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* La provenance, discrètement. `/summary` sert la TAXONOMIE et rien
          d'autre : ni source, ni `snapshot_date`. On ne va pas chercher la date
          dans le payload de la watchlist pour combler le trou — ce sont deux
          objets, et emprunter un champ à l'un pour dater l'autre afficherait un
          instantané que cet endpoint n'a pas servi. */}
      {provenanceNotice(view) && (
        <p className="text-xxs text-text-tertiary">{provenanceNotice(view)}</p>
      )}

      {unpricedNotice(view.unpricedLines) && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {unpricedNotice(view.unpricedLines)}
        </p>
      )}

      {/* Quelles lignes manquent de secteur, NOMMÉES : une part non classée
          anonyme ne se corrige pas. Rien ne s'affiche quand elle est vide — la
          tranche à 0,00 % dit déjà que la mesure a eu lieu. */}
      {unclassifiedNotice(view.unclassified, { unit: 'ligne' }) && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {unclassifiedNotice(view.unclassified, { unit: 'ligne' })}
        </p>
      )}

      {/* La phrase du back, VERBATIM. Elle dit la même chose que ce composant —
          exposition contre composition, part non classée jamais répartie, aucun
          verdict — et la reformuler ferait diverger deux descriptions d'une
          seule règle. Repliée : elle est longue, et elle ne change pas. */}
      {plainNote(view.note) && (
        <ExpandableNote
          label="Ce que le back dit de cette répartition"
          items={[plainNote(view.note)]}
          numbered={false}
        />
      )}
    </div>
  );
}
