import { useMarketColors } from '../markets/colors';

/** Élan 3 mois contre 12 mois : des chiffres servis, une seule teinte, aucune étiquette. */
export default function MomentumBlock({ momentum }) {
  const C = useMarketColors();
  if (!momentum) return null;
  const { windowText, reasonText, gapText, pace3Text, pace12Text, note } = momentum;
  const value = { color: C.textSecondary };

  return (
    <div className="mt-2 pt-2 text-[10px]" style={{ borderTop: `0.5px solid ${C.cardBorder}`, color: C.textTertiary }}>
      <div className="uppercase tracking-[0.06em] font-medium">Élan 3 mois contre 12 mois</div>
      {reasonText ? (
        <div className="mt-0.5">{reasonText}</div>
      ) : (
        <>
          <div className="mt-0.5">
            Niveau moyen sur 3 mois face à 12 mois{' '}
            <span className="font-mono font-tabular" style={value}>{gapText}</span>
          </div>
          <div className="mt-0.5">
            Rythme mensuel moyen : 3 mois{' '}
            <span className="font-mono font-tabular" style={value}>{pace3Text}</span>
            {' · '}12 mois{' '}
            <span className="font-mono font-tabular" style={value}>{pace12Text}</span>
          </div>
        </>
      )}
      {windowText && <div className="mt-0.5" style={{ color: C.textMuted }}>{windowText}</div>}
      {note && <div className="mt-0.5" style={{ color: C.textMuted }}>{note}</div>}
    </div>
  );
}
