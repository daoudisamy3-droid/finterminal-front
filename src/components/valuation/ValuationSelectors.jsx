import {
  EQUITY_RISK_PREMIUM_OPTIONS,
  HORIZON_OPTIONS,
  TERMINAL_GROWTH_OPTIONS,
  VALUATION_YEAR_OPTIONS,
} from './labels';

const SELECT_CLASS =
  'h-8 px-2 rounded-btn bg-bg border border-border text-xs text-text-primary focus:outline-none focus:border-border-hover';

function Field({ label, hint, children }) {
  return (
    <label className="flex items-center gap-2 text-xs text-text-secondary" title={hint}>
      <span className="whitespace-nowrap">{label}</span>
      {children}
    </label>
  );
}

/**
 * Les sélecteurs du modèle. Trois listes FERMÉES, et c'est ce qui rend les
 * erreurs inexprimables depuis l'écran :
 *
 * - l'horizon n'a que deux valeurs (5 et 10 ans, les deux conventions de la
 *   littérature) ; le back refuse tout le reste en 422 avant tout appel ;
 * - la prime de risque se choisit en FRACTION, jamais en points — le back
 *   refuse en 422 une prime écrite en points, et une saisie libre laisserait
 *   l'utilisateur écrire « 4,5 » pour 4,5 % ;
 * - la croissance perpétuelle est plafonnée par le taux sans risque servi, et
 *   le plafonnement se voit dans le payload plutôt que dans le sélecteur.
 */
export function ModelSelectors({
  horizonYears,
  onHorizonYears,
  terminalGrowth,
  onTerminalGrowth,
  equityRiskPremium,
  onEquityRiskPremium,
  dimmed = false,
}) {
  return (
    <div className={`flex items-center gap-4 flex-wrap ${dimmed ? 'opacity-60' : ''}`}>
      <Field label="Période explicite" hint="Deux conventions de la littérature, et rien d’autre">
        <select
          value={horizonYears}
          onChange={(e) => onHorizonYears(Number(e.target.value))}
          className={SELECT_CLASS}
        >
          {HORIZON_OPTIONS.map((o) => (
            <option key={o.years} value={o.years}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="Croissance perpétuelle"
        hint="Plafonnée par le taux sans risque servi ; le plafonnement apparaît dans le détail"
      >
        <select
          value={terminalGrowth}
          onChange={(e) => onTerminalGrowth(Number(e.target.value))}
          className={SELECT_CLASS}
        >
          {TERMINAL_GROWTH_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="Prime de risque"
        hint="« servie » garde la constante datée et sourcée du serveur ; toute autre valeur l’impose"
      >
        <select
          value={equityRiskPremium === null ? '' : String(equityRiskPremium)}
          onChange={(e) => onEquityRiskPremium(e.target.value === '' ? null : Number(e.target.value))}
          className={SELECT_CLASS}
        >
          {EQUITY_RISK_PREMIUM_OPTIONS.map((o) => (
            <option key={String(o.value)} value={o.value === null ? '' : String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}

/**
 * Profondeur d'historique. Elle borne l'HISTORIQUE affiché et jamais la
 * distribution : quartiles et percentile courant restent calculés sur
 * l'histoire complète, côté serveur.
 */
export function YearsSelector({ years, onYears, dimmed = false }) {
  return (
    <div className={dimmed ? 'opacity-60' : ''}>
      <Field
        label="Exercices affichés"
        hint="Borne l’historique affiché ; les quartiles et le percentile restent calculés sur l’histoire complète"
      >
        <select
          value={years}
          onChange={(e) => onYears(Number(e.target.value))}
          className={SELECT_CLASS}
        >
          {VALUATION_YEAR_OPTIONS.map((o) => (
            <option key={o.years} value={o.years}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
