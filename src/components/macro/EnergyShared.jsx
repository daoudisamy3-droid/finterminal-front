import { SEMANTIC_COLORS } from '../markets/colors';
import { Card } from './SectionShell';
import { NEGATIVE_BASE_EXPLANATION } from './energyLabels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Briques partagées par les deux sections énergie.
 *
 * AUCUNE COULEUR DIRECTIONNELLE NULLE PART ICI, et c'est la même règle que
 * `IndicatorTile` et `PositioningSection` : un stock de brut qui monte, un
 * stock d'essence qui monte et un taux d'utilisation qui monte ne se lisent pas
 * dans le même sens, et il n'existe pas de convention qui vaille pour les dix
 * séries du pétrole et les huit régions du gaz. Le SIGNE est rendu (le « + »),
 * le jugement reste au lecteur.
 */

/** Une ligne libellé / valeur, alignée comme celles du positionnement COT. */
export function Row({ label, value, title, dim = false }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <span className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        {label}
      </span>
      <span
        className="font-mono font-tabular text-[12px] text-right"
        style={{ color: dim ? SEMANTIC_COLORS.textMuted : SEMANTIC_COLORS.textPrimary }}
        title={title}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * LA VARIATION, ET LE POURCENTAGE SEULEMENT S'IL EST SERVI.
 *
 * Quand le back refuse le pourcentage (`negative_base`), on affiche la
 * variation ABSOLUE et la RAISON, jamais un quotient qui se lit à l'envers.
 * Les importations nettes valent −3 740 kb/j : passer de −3 759 à −3 740, c'est
 * exporter moins, et « −0,5 % » se lirait comme une baisse.
 *
 * Le composant ne reconstruit JAMAIS le pourcentage depuis la valeur et la
 * précédente : le back l'a refusé sur une mesure, et le refaire ici annulerait
 * la décision en la rendant invisible.
 */
export function ChangeCell({ change, label }) {
  if (!change) return <Row label={label} value="—" dim />;

  if (change.percentRefused) {
    return (
      <>
        <Row
          label={label}
          value={change.absoluteText}
          title={`${change.reasonLabel ?? change.reason} — ${NEGATIVE_BASE_EXPLANATION}`}
        />
        <div className="text-[10px] leading-snug pl-0.5" style={{ color: SEMANTIC_COLORS.textMuted }}>
          en valeur absolue — base négative, un pourcentage s’y lirait à l’envers
        </div>
      </>
    );
  }

  const value = change.pctText ? `${change.absoluteText} (${change.pctText})` : change.absoluteText;
  return <Row label={label} value={value} />;
}

/**
 * LA FRAÎCHEUR, EXPLICITEMENT — et les deux rapports ne la portent pas
 * pareil, donc ce bloc ne les uniformise pas.
 *
 * Le GAZ écrit sa propre date de parution, son heure ET la suivante : trois
 * faits, aucun déduit. Le PÉTROLE n'a qu'un `Last-Modified` HTTP, mesuré à
 * 13:36 GMT soit 09:36 ET — 54 minutes AVANT la publication annoncée de
 * 10:30 ET, parce que les fichiers sont écrits avant d'être publiés. On relaie
 * donc l'instant SERVI, en UTC, étiqueté comme l'en-tête du fichier, et le
 * calendrier ANNONCÉ séparément, étiqueté comme annoncé.
 *
 * AUCUNE CONVERSION DE FUSEAU, JAMAIS : afficher « publié à 10:30 ET » sous un
 * en-tête qui dit 09:36 ET serait fabriquer une heure que personne n'a mesurée.
 */
export function FreshnessCard({ freshness, kind }) {
  if (!freshness) return null;
  const isGas = kind === 'gas';

  return (
    <Card padding="12px 16px">
      <div
        className="text-[10px] uppercase tracking-[0.08em]"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        Fraîcheur de la donnée
      </div>

      <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-x-6">
        <div>
          <Row
            label="Semaine close le"
            value={freshness.periodEndText ?? '—'}
            title="Les deux rapports portent sur la semaine close le vendredi."
          />
          {freshness.ageText && <Row label="Âge" value={freshness.ageText} />}
        </div>

        <div>
          {isGas ? (
            <>
              {/* Le fichier écrit littéralement ces trois faits. */}
              <Row
                label="Publié le"
                value={
                  freshness.releasedDateText
                    ? `${freshness.releasedDateText}${
                        freshness.releasedTimeEt ? ` à ${freshness.releasedTimeEt} ET` : ''
                      }`
                    : '—'
                }
                title="Date et heure écrites dans le fichier de l’EIA, relayées telles quelles."
              />
              <Row
                label="Publication suivante"
                value={
                  freshness.nextReleaseDateText
                    ? `${freshness.nextReleaseDateText}${
                        freshness.releaseWeekday ? ` (${freshness.releaseWeekday}` : ''
                      }${freshness.releaseTimeEt ? ` ${freshness.releaseTimeEt} ET)` : freshness.releaseWeekday ? ')' : ''}`
                    : '—'
                }
                title="Date annoncée par le fichier lui-même."
              />
            </>
          ) : (
            <>
              {/* PAS une heure de publication : l'en-tête du fichier. */}
              <Row
                label="En-tête du fichier"
                value={freshness.publishedAtText ?? '—'}
                title="En-tête HTTP Last-Modified des tableaux, relayé tel quel et jamais converti : mesuré 54 minutes AVANT la publication annoncée, les fichiers étant écrits avant d’être publiés."
              />
              <Row
                label="Publication annoncée"
                value={
                  freshness.releaseWeekday
                    ? `${freshness.releaseWeekday}${
                        freshness.releaseTimeEt ? ` ${freshness.releaseTimeEt} ET` : ''
                      }, hebdomadaire`
                    : '—'
                }
                title="Calendrier annoncé par l’EIA — distinct de l’en-tête du fichier ci-dessus."
              />
            </>
          )}
        </div>
      </div>

      {!isGas && (
        <div className="mt-2 text-[10px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textMuted }}>
          Le rapport pétrole n’écrit pas sa date : l’instant ci-dessus est l’en-tête HTTP du fichier, relayé tel quel
          et non converti. Il confirme le jour de publication, pas l’heure.
          {freshness.tablesRead?.length > 0 && (
            <> Tableaux lus : {freshness.tablesRead.join(', ')}.</>
          )}
          {freshness.tablesAligned === false && (
            <> Les tableaux ne portent pas la même semaine — le back l’indique.</>
          )}
        </div>
      )}
      {isGas && freshness.fiveYearWindow && (
        <div className="mt-2 text-[10px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textMuted }}>
          Moyenne 5 ans publiée par l’EIA sur la fenêtre {freshness.fiveYearWindow}. La fenêtre est GLISSANTE : un
          écart à une moyenne dont on ne connaît pas les années est un écart à rien.
        </div>
      )}
    </Card>
  );
}

/**
 * LE RATTACHEMENT AU PORTEFEUILLE, FACTUEL ET RIEN DE PLUS.
 *
 * `portfolio_links` expose le lien DÉJÀ déclaré côté back dans
 * `PORTFOLIO_COMMODITY_MAPPING`, exactement comme le COT expose `yahoo_symbol`.
 * Aucun mot de signal, aucune couleur de jugement : un niveau de stocks n'est
 * pas un avis sur EOG. Le back sert `no_signal` et cette phrase est rendue
 * VERBATIM, comme `pricing.note` et `fx.approximation` du portefeuille.
 */
export function PortfolioLinkCard({ links, noSignal }) {
  if (!links?.length && !noSignal) return null;
  return (
    <Card padding="12px 16px">
      {links?.length > 0 && (
        <>
          <div
            className="text-[10px] uppercase tracking-[0.08em]"
            style={{ color: SEMANTIC_COLORS.textSecondary }}
          >
            Rattachement au portefeuille
          </div>
          {links.map((link) => (
            <div key={link.ticker} className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              <span className="font-mono" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                {link.ticker}
              </span>{' '}
              — contrats rattachés : {link.text || '—'}
            </div>
          ))}
        </>
      )}
      {noSignal && (
        <div
          className="mt-2 pt-2 text-[10px] leading-relaxed"
          style={{
            borderTop: links?.length ? `0.5px solid ${SEMANTIC_COLORS.cardBorder}` : 'none',
            color: SEMANTIC_COLORS.textMuted,
            fontFamily: SANS,
          }}
        >
          {noSignal}
        </div>
      )}
    </Card>
  );
}

/**
 * Une note du back ou de la table de libellés, rendue en encart discret.
 *
 * Sert aux SOMMES INTERDITES : trois des huit lignes du gaz sont les totaux de
 * trois autres, et la SPR ne s'ajoute jamais au brut commercial. Une grille de
 * tuiles côte à côte invite à la somme ; la note est ce qui l'empêche.
 */
export function NoSumNote({ children }) {
  return (
    <div
      className="text-[11px] leading-relaxed"
      style={{
        color: SEMANTIC_COLORS.textSecondary,
        backgroundColor: SEMANTIC_COLORS.amberSoft,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '8px',
        padding: '8px 10px',
        fontFamily: SANS,
      }}
    >
      <span style={{ color: SEMANTIC_COLORS.amber, fontWeight: 600 }}>Ne pas additionner · </span>
      {children}
    </div>
  );
}
