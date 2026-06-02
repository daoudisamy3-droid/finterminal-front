import { SEMANTIC_COLORS, pnlTextHex } from '../markets/colors';
import { formatMacroValue, formatObservationDate } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function Card({ children }) {
  return (
    <div
      className="flex flex-col gap-2.5"
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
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
  return (
    <div
      className="text-[10px] uppercase tracking-[0.08em] font-medium"
      style={{ color: SEMANTIC_COLORS.textSecondary }}
    >
      {children}
    </div>
  );
}

function DualValue({ left, right }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {[left, right].map((side) => (
        <div key={side.label}>
          <div
            className="text-[20px] font-semibold leading-tight"
            style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
          >
            {formatMacroValue(side.value, side.format)}
          </div>
          <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {side.label}
          </div>
          {side.date && (
            <div className="text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              {formatObservationDate(side.date)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function GdpCard({ euEntry, usEntry }) {
  return (
    <Card>
      <Label>Croissance PIB</Label>
      <DualValue
        left={{
          label: 'Zone Euro',
          value: euEntry?.value,
          date: euEntry?.date,
          format: 'percent_signed',
        }}
        right={{
          label: 'États-Unis',
          value: usEntry?.value,
          date: usEntry?.date,
          format: 'percent_signed',
        }}
      />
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
  const change1y = entry?.change_1y_pct;
  const changeColor =
    change1y === null || change1y === undefined
      ? SEMANTIC_COLORS.textTertiary
      : pnlTextHex(change1y);

  return (
    <Card>
      <Label>Ventes de détail US</Label>
      <div
        className="text-[22px] font-semibold leading-none"
        style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
      >
        {formatMacroValue(entry?.value, 'millions_usd')}
      </div>
      <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        {formatObservationDate(entry?.date)}
      </div>
      <div
        className="pt-2 mt-1"
        style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
      >
        {change1y !== null && change1y !== undefined && !Number.isNaN(change1y) ? (
          <div className="text-[11px]" style={{ color: changeColor }}>
            {formatMacroValue(change1y, 'percent_signed')} vs an dernier
          </div>
        ) : (
          <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            Historique indisponible
          </div>
        )}
      </div>
    </Card>
  );
}
