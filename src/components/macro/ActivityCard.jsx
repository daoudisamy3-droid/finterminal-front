import { useMarketColors, pnlTextHex } from '../markets/colors';
import { formatMacroValue, formatObservationDate, gdpView } from './labels';
import MomentumBlock from './MomentumBlock';
import { momentumView } from '../../utils/macroMomentum';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function Card({ children }) {
  const C = useMarketColors();
  return (
    <div
      className="flex flex-col gap-2.5"
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '10px',
        padding: '14px',
        fontFamily: SANS,
      }}
    >
      {children}
    </div>
  );
}

function Label({ children }) {
  const C = useMarketColors();
  return (
    <div
      className="text-[10px] uppercase tracking-[0.08em] font-medium"
      style={{ color: C.textSecondary }}
    >
      {children}
    </div>
  );
}

function DualValue({ left, right }) {
  const C = useMarketColors();
  return (
    <div className="grid grid-cols-2 gap-2">
      {[left, right].map((side) => (
        <div key={side.label}>
          <div
            className="text-[20px] font-semibold leading-tight"
            style={{ color: C.textPrimary, letterSpacing: '-0.02em' }}
          >
            {formatMacroValue(side.value, side.format)}
          </div>
          <div className="text-[11px]" style={{ color: C.textTertiary }}>
            {side.label}
          </div>
          {side.date && (
            <div className="text-[10px]" style={{ color: C.textTertiary }}>
              {formatObservationDate(side.date)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// Les deux PIB ne mesurent pas la même chose (glissement annuel contre
// trimestre annualisé) : chaque valeur porte sa mesure, et le pied de carte dit
// qu'ils ne se comparent pas. Le libellé servi complet reste en infobulle.
export function GdpCard({ euEntry, usEntry }) {
  const C = useMarketColors();
  const sides = [
    { label: 'Zone Euro', view: gdpView(euEntry) },
    { label: 'États-Unis', view: gdpView(usEntry) },
  ];
  const differ = sides.every((s) => s.view.measure) && sides[0].view.measure !== sides[1].view.measure;
  return (
    <Card>
      <Label>Croissance du PIB réel</Label>
      <div className="grid grid-cols-2 gap-2">
        {sides.map(({ label, view }) => (
          <div key={label} title={view.servedLabel ?? undefined}>
            <div
              className="text-[20px] font-semibold leading-tight"
              style={{ color: C.textPrimary, letterSpacing: '-0.02em' }}
            >
              {formatMacroValue(view.value, 'percent_signed')}
            </div>
            <div className="text-[11px]" style={{ color: C.textTertiary }}>
              {label}
              {view.measure ? ` · ${view.measure}` : ''}
            </div>
            {view.dateText && (
              <div className="text-[10px]" style={{ color: C.textTertiary }}>
                {view.dateText}
              </div>
            )}
          </div>
        ))}
      </div>
      {differ && (
        <div className="text-[10px]" style={{ color: C.textTertiary }}>
          Deux mesures différentes : elles ne se comparent pas directement.
        </div>
      )}
    </Card>
  );
}

export function UnemploymentCard({ euEntry, usEntry }) {
  return (
    <Card>
      <Label>Chômage</Label>
      <DualValue
        left={{
          label: 'Zone Euro',
          value: euEntry?.value,
          date: euEntry?.date,
          format: 'percent',
        }}
        right={{
          label: 'États-Unis',
          value: usEntry?.value,
          date: usEntry?.date,
          format: 'percent',
        }}
      />
    </Card>
  );
}

export function RetailSalesCard({ entry }) {
  const C = useMarketColors();
  const change1y = entry?.change_1y_pct;
  const changeColor =
    change1y === null || change1y === undefined
      ? C.textTertiary
      : pnlTextHex(C, change1y);

  return (
    <Card>
      <Label>Ventes de détail US</Label>
      <div
        className="text-[22px] font-semibold leading-none"
        style={{ color: C.textPrimary, letterSpacing: '-0.02em' }}
      >
        {formatMacroValue(entry?.value, 'millions_usd')}
      </div>
      <div className="text-[11px]" style={{ color: C.textTertiary }}>
        {formatObservationDate(entry?.date)}
      </div>
      <div
        className="pt-2 mt-1"
        style={{ borderTop: `0.5px solid ${C.cardBorder}` }}
      >
        {change1y !== null && change1y !== undefined && !Number.isNaN(change1y) ? (
          <div className="text-[11px]" style={{ color: changeColor }}>
            {formatMacroValue(change1y, 'percent_signed')} vs an dernier
          </div>
        ) : (
          <div className="text-[11px]" style={{ color: C.textTertiary }}>
            Historique indisponible
          </div>
        )}
      </div>
      <MomentumBlock momentum={momentumView(entry)} />
    </Card>
  );
}
