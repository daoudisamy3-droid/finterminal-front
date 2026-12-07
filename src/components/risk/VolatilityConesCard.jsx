import { useTickerVolatilityCones } from '../../hooks/useTickerVolatilityCones';
import { DataUnavailable, ExpandableNote, LoadingSkeleton } from '../ui';
import { RiskCard } from './RiskCard';
import SessionCloseLines from '../portfolio/SessionCloseLines';
import {
  conePctText,
  coverageLine,
  currencyNotice,
  forecastNotice,
  methodLine,
  percentileDefinitionLine,
} from '../../utils/volatilityCones';
import { formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { truncatedDetail } from '../../utils/truncatedHistory';

const TH = 'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-2';
const TD = 'py-2 px-2 text-right font-mono font-tabular text-[13px] whitespace-nowrap';

/**
 * Cônes de volatilité réalisée — huit fenêtres, leur distribution, la fenêtre
 * courante et son percentile.
 *
 * ## POURQUOI UN TABLEAU ET PAS UN RUBAN
 *
 * Une volatilité annualisée n'est pas bornée : mesuré sur les quatre séries du
 * jeu d'essai, `distribution.max_pct` monte à **1 114,08 %**. Une jauge dont la
 * largeur serait cette grandeur n'aurait aucune échelle, et un plafonnement
 * afficherait 100 % là où la donnée en dit onze fois plus — c'est la garde de
 * front #67, où 6,35 avait été mesuré sur la rotation d'ISDW. Les cinq
 * quantiles sortent donc en colonnes de nombres.
 *
 * Le PERCENTILE, lui, est borné, et c'est la seule grandeur de cette carte qui
 * reçoit un repère graphique — un **repère de POSITION**, jamais une largeur :
 * une position porte une coordonnée, une surface porte une quantité. Et la
 * borne est **vérifiée** dans le payload (`percentileView`), pas supposée : hors
 * bornes, le nombre sort sans repère plutôt que ramené dans la piste.
 *
 * ## LE REFUS PARTIEL S'AFFICHE, LIGNE PAR LIGNE
 *
 * Une fenêtre sous son seuil sort vide avec ses DEUX comptes à la place du
 * chiffre — `205 / 1 009 observations` et `1 / 5 fenêtres disjointes` sur la
 * fenêtre de 252 séances de TTAN. Les cinq fenêtres servies restent affichées
 * au-dessus. Masquer la carte entière, ou servir un tiret nu, jetterait cinq
 * mesures justes pour trois absences.
 *
 * ## AUCUN AVIS N'EST SERVI
 *
 * Un percentile est une coordonnée. Aucune zone nommée, aucune teinte qui
 * change avec le chiffre, aucune flèche : le repère est gris, la même teinte
 * quelle que soit la valeur. `check:cones-iv` grep le vocabulaire, les teintes
 * sémantiques, les flèches et tout littéral de couleur dans ce fichier.
 */
export default function VolatilityConesCard({ symbol }) {
  const { data: view, isLoading, isError, error } = useTickerVolatilityCones(symbol);

  const title = 'Cônes de volatilité réalisée';

  if (isLoading) {
    return (
      <RiskCard title={title}>
        <LoadingSkeleton className="h-48" />
      </RiskCard>
    );
  }

  // 404 `out_of_coverage` : AUCUNE des huit fenêtres n'atteint son seuil. Le
  // `detail` du back porte les deux comptes de la plus courte, donc on le rend
  // tel quel plutôt que d'écrire une phrase maison qui en nommerait une cause.
  if (view?.state === 'unavailable') {
    return (
      <RiskCard title={title}>
        <DataUnavailable
          reason={
            view.detail ??
            'Aucune des fenêtres n’atteint son seuil d’historique : il n’y a pas de distribution dans laquelle situer la fenêtre courante.'
          }
        />
      </RiskCard>
    );
  }

  // 404 SANS le marqueur `out_of_coverage`.
  //
  // CE TEXTE A ÉTÉ CORRIGÉ APRÈS MESURE, ET LA CORRECTION EST LE SUJET. Il
  // disait « soit le symbole lui est inconnu, soit la version déployée ne sert
  // pas encore cette route » — vrai le 2026-10-10 au matin, quand la route
  // répondait `{"detail":"Not Found"}` parce que la PR back #157 n'était pas
  // fusionnée. Elle l'est (`main` back = `841d641`), et la route sert : mesuré
  // le 2026-10-10, `GET /ticker/ZZZZNOPE/volatility-cones` rend
  // `{"detail":"Ticker ZZZZNOPE introuvable"}`, le seul `raise` nu du routeur
  // étant `TickerNotFoundError`. La seconde moitié de la phrase était donc
  // devenue fausse — et un écran qui énumère une cause morte fait douter de
  // celle qui reste.
  //
  // UN ÉCRAN NE DÉCRIT PAS L'ÉTAT D'UN DÉPLOIEMENT : il ne peut pas le mesurer,
  // et la phrase vieillit toute seule. Quatrième phrase en dur de ce dépôt à
  // devenir fausse (front #64, #65, et la phrase ROIC − WACC de `/quality`).
  // Ce qui reste ici est ce que le front MESURE vraiment : le corps ne porte
  // pas `out_of_coverage`, donc ce refus ne parle pas d'un historique trop
  // court — et la raison servie est rendue telle quelle, jamais reformulée.
  if (view?.state === 'not_found') {
    return (
      <RiskCard title={title}>
        <DataUnavailable
          reason={
            view.detail ??
            'Les cônes ne sont pas servis pour ce symbole. Le back a répondu 404 sans nommer de raison : ce refus ne porte pas sur un historique trop court.'
          }
        />
        <p className="text-xxs text-text-tertiary mt-2">
          Ce 404 ne porte pas le marqueur d’un historique insuffisant : il ne dit rien de la
          profondeur disponible pour ce symbole.
        </p>
      </RiskCard>
    );
  }

  if (isError || !view || view.state !== 'served') {
    return (
      <RiskCard title={title}>
        <DataUnavailable
          reason={
            truncatedDetail(error) ??
            'Les cônes n’ont pas pu être calculés (source de prix injoignable). Réessaie plus tard.'
          }
        />
      </RiskCard>
    );
  }

  const notes = [
    currencyNotice(view),
    forecastNotice(view),
    percentileDefinitionLine(view),
    view.params.intervalReason,
    view.note,
  ].filter(Boolean);

  return (
    <RiskCard
      title={title}
      subtitle={[
        view.asOf ? `Séance close du ${formatDateShort(view.asOf)}` : null,
        view.currency,
        methodLine(view),
      ]
        .filter(Boolean)
        .join(' · ')}
      source="calcul FinTerminal (Yahoo Finance)"
      footer={
        <>
          {coverageLine(view) && <p>{coverageLine(view)}</p>}
          {currencyNotice(view) && <p>{currencyNotice(view)}</p>}
          <ExpandableNote
            label={`Ce que cette mesure est, et ce qu’elle n’est pas (${formatNumber(notes.length, 0)})`}
            items={notes}
          />
        </>
      }
    >
      {view.sessionLines.length > 0 && (
        <div className="mb-3">
          <SessionCloseLines lines={view.sessionLines} />
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-border">
              <th className={`${TH} text-left`}>Fenêtre</th>
              <th className={`${TH} text-right`} title="Volatilité réalisée de la fenêtre qui se termine à la dernière séance close">
                Courante
              </th>
              <th className={`${TH} text-right`}>Percentile</th>
              <th className={`${TH} text-right`}>Minimum</th>
              <th className={`${TH} text-right`}>p25</th>
              <th className={`${TH} text-right`}>Médiane</th>
              <th className={`${TH} text-right`}>p75</th>
              <th className={`${TH} text-right`}>Maximum</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.window} className="border-b border-border last:border-b-0 align-top">
                <td className="py-2 px-2 text-sm text-text-primary whitespace-nowrap">
                  <span className="font-mono font-tabular">{formatNumber(r.window, 0)}</span>
                  <span className="text-text-tertiary"> séances</span>
                  {/* Les deux comptes du seuil, affichés dans les DEUX cas : au-dessus
                      du seuil ils disent sur quoi la distribution est bâtie, en
                      dessous ils disent de combien il manque. */}
                  {r.observationsText && (
                    <div className="text-xxs text-text-tertiary font-mono font-tabular">
                      {r.observationsText}
                    </div>
                  )}
                  {r.independentWindowsText && (
                    <div className="text-xxs text-text-tertiary font-mono font-tabular">
                      {r.independentWindowsText}
                    </div>
                  )}
                </td>
                {r.refused ? (
                  // Une ligne refusée ne rend ni un tiret nu ni un zéro : elle
                  // rend sa raison, sur toute la largeur des colonnes de valeur.
                  <td className="py-2 px-2 text-xxs text-text-tertiary leading-snug" colSpan={7}>
                    {r.reasonLabel ?? r.status}
                  </td>
                ) : (
                  <>
                    <td className={`${TD} text-text-primary`}>{conePctText(r.current.pct)}</td>
                    <td className={TD}>
                      <div className="text-text-primary">{r.current.percentile.text}</div>
                      {r.current.percentile.inRange && (
                        // Repère de POSITION, teinte unique. Aucune largeur
                        // proportionnelle, aucun plafonnement : la coordonnée
                        // est déjà bornée et elle a été vérifiée dans le payload.
                        <div className="relative h-1 mt-1 bg-bg-hover rounded-badge">
                          <span
                            className="absolute top-0 h-1 w-px bg-text-secondary"
                            style={{ left: `${r.current.percentile.value}%` }}
                          />
                        </div>
                      )}
                      {r.current.windowFirstSession && r.current.windowLastSession && (
                        <div className="text-xxs text-text-tertiary font-normal">
                          {formatDateShort(r.current.windowFirstSession)} →{' '}
                          {formatDateShort(r.current.windowLastSession)}
                        </div>
                      )}
                    </td>
                    <td className={`${TD} text-text-secondary`}>
                      <div>{conePctText(r.distribution.minPct)}</div>
                      {/* Min et max ne sont pas des quantiles : deux séances
                          réelles, et leur date est ce qui l'empêche de se lire
                          comme une borne de la distribution. */}
                      {r.minSession && (
                        <div className="text-xxs text-text-tertiary font-normal">
                          {formatDateShort(r.minSession)}
                        </div>
                      )}
                    </td>
                    <td className={`${TD} text-text-secondary`}>{conePctText(r.distribution.p25Pct)}</td>
                    <td className={`${TD} text-text-secondary`}>{conePctText(r.distribution.medianPct)}</td>
                    <td className={`${TD} text-text-secondary`}>{conePctText(r.distribution.p75Pct)}</td>
                    <td className={`${TD} text-text-secondary`}>
                      <div>{conePctText(r.distribution.maxPct)}</div>
                      {r.maxSession && (
                        <div className="text-xxs text-text-tertiary font-normal">
                          {formatDateShort(r.maxSession)}
                        </div>
                      )}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </RiskCard>
  );
}
