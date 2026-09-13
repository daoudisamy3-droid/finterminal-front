import { KPICard, ExpandableNote } from '../ui';
import { cashCardView, CASH_CARD_LABEL } from '../../utils/cashCard';

/**
 * Les liquidités — une CARTE, au même rang que « Valeur actuelle ».
 *
 * Elle remplace `CashLine`, qui servait le même solde en une ligne discrète
 * sous les totaux. Le critère du remplacement est simple : **aucune
 * information servie deux fois sur le même écran.** La ligne et la carte
 * auraient affiché le même `cash_eur` et les mêmes poches, donc l'une des deux
 * devait partir — et c'est la ligne, parce qu'un solde n'est pas une note de
 * bas de page. Son contenu UNIQUE (le diagnostic du back, `computed_eur` et ses
 * composantes) est absorbé dans le dépliage ci-dessous : rien n'est perdu.
 *
 * **Une carte KPI, pas une jauge.** Une barre de progression demanderait un
 * maximum, et le cash n'en a pas : inventer un plafond pour donner une largeur
 * à une barre serait inventer une échelle. Le chiffre se lit seul.
 *
 * **Aucun style propre.** Le fond, la bordure, la typo tabulaire et la hauteur
 * minimale viennent de `KPICard`, donc la carte est au pixel celle de ses trois
 * voisines. Le thème du dépôt est dark-only — palette fixe dans
 * `tailwind.config.js`, ni `darkMode` ni `prefers-color-scheme` — si bien que
 * « respecter le dark mode » veut dire n'employer que les tokens sémantiques.
 * Une couleur brute ici ne serait pas « claire », elle serait fausse.
 *
 * Tout le calcul vit dans `utils/cashCard.js`, et c'est ce qui rend cet écran
 * vérifiable sans moteur de rendu : `scripts/check-cash-card.mjs` l'exécute sur
 * le payload v10 réel.
 */
export default function CashCard({ cashEur, unavailableReason, diagnostics, fxAsOf }) {
  const view = cashCardView({ cashEur, unavailableReason, diagnostics, fxAsOf });

  return (
    <KPICard
      label={CASH_CARD_LABEL}
      value={view.amount}
      // Le mot « Indisponible » est une phrase, pas un montant : il ne prend
      // donc pas la graisse ni la taille d'un chiffre. C'est la seule chose que
      // cette carte ajuste, et elle le fait par le crochet prévu par `KPICard`.
      valueClassName={view.available ? '' : 'text-base font-normal text-text-secondary'}
      footer={
        <div className="space-y-1">
          {view.reason && (
            <div className="text-xs text-text-secondary">{view.reason}</div>
          )}

          {/* Les poches, dans leur devise native, jamais converties entre
              elles. C'est la forme qui ne peut pas mentir. */}
          {view.pockets && (
            <div className="font-mono font-tabular text-xs text-text-secondary">
              {view.pockets}
            </div>
          )}

          {/* Le change employé ET sa date. « Data age always visible » : un
              taux sans date se croit frais. Il n'apparaît que s'il a
              réellement servi à convertir une poche. */}
          {view.spot && (
            <div className="text-xxs text-text-tertiary">
              {view.spot}
              {view.spotAsOf && ` · ${view.spotAsOf}`}
            </div>
          )}

          {/* Le diagnostic du back, replié. La note est rendue VERBATIM — la
              réécrire ferait diverger deux descriptions du même calcul. */}
          <ExpandableNote
            label="Diagnostic servi par le back"
            items={view.diagnosticTerms}
            numbered={false}
            outro={view.note}
          />
        </div>
      }
    />
  );
}
