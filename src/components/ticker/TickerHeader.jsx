import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import {
  formatCurrency,
  formatPercent,
  formatLargeNumber,
  formatNumber,
} from '../../utils/format';
import { formatDateRelative } from '../../utils/date';
import { LoadingSkeleton, DataUnavailable } from '../ui';

const FLAGS = {
  US: '🇺🇸', 'United States': '🇺🇸',
  DE: '🇩🇪', Germany: '🇩🇪',
  FR: '🇫🇷', France: '🇫🇷',
  GB: '🇬🇧', 'United Kingdom': '🇬🇧',
  JP: '🇯🇵', Japan: '🇯🇵',
  CN: '🇨🇳', China: '🇨🇳',
  CA: '🇨🇦', Canada: '🇨🇦',
  CH: '🇨🇭', Switzerland: '🇨🇭',
};

function CountryFlag({ country }) {
  if (!country) return null;
  return <span>{FLAGS[country] || '🌐'}</span>;
}

export default function TickerHeader({ symbol }) {
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
  } = useTickerProfile(symbol);
  const {
    data: quote,
    isLoading: quoteLoading,
    isError: quoteError,
  } = useTickerQuote(symbol);

  if (profileLoading || quoteLoading) {
    return (
      <header className="h-[120px] bg-bg border-b border-border px-6 flex items-center sticky top-12 z-10 shrink-0">
        <LoadingSkeleton className="h-16 w-full" />
      </header>
    );
  }

  if (profileError && quoteError) {
    return (
      <header className="h-[120px] bg-bg border-b border-border px-6 flex items-center sticky top-12 z-10 shrink-0">
        <DataUnavailable reason="Impossible de charger les données du ticker" />
      </header>
    );
  }

  const isPositive = (quote?.change ?? 0) >= 0;
  const changeColor = isPositive ? 'text-semantic-positive' : 'text-semantic-negative';
  const currency = profile?.currency || 'USD';
  const cashSymbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  return (
    <header className="h-[120px] bg-bg border-b border-border px-6 flex items-center sticky top-12 z-10 shrink-0">
      <div className="w-full grid grid-cols-12 gap-6 items-center">
        {/* Zone 1 - Identité */}
        <div className="col-span-3 flex items-center gap-3 min-w-0">
          {profile?.image ? (
            <img
              src={profile.image}
              alt={`Logo ${profile.companyName || symbol}`}
              className="w-10 h-10 rounded-btn bg-bg-card object-contain shrink-0"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <div className="w-10 h-10 rounded-btn bg-bg-card border border-border shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-base font-semibold text-text-primary truncate">
              {profile?.companyName || symbol}
            </div>
            <div className="text-xs text-text-secondary truncate">
              <span className="font-mono font-medium">{symbol}</span>
              {profile?.exchange && <> · {profile.exchange}</>}
              {profile?.country && (
                <>
                  {' '}· <CountryFlag country={profile.country} /> {profile.country}
                </>
              )}
            </div>
            <div className="text-xxs text-text-tertiary truncate">
              {profile?.sector}
              {profile?.industry && <> · {profile.industry}</>}
            </div>
          </div>
        </div>

        {/* Zone 2 - Prix principal */}
        <div className="col-span-4">
          <div className="font-mono text-[38px] font-semibold text-text-primary leading-none font-tabular">
            {formatCurrency(quote?.price, currency)}
          </div>
          <div className={`font-mono text-base font-medium font-tabular mt-1 ${changeColor}`}>
            {isPositive ? '+' : ''}
            {formatCurrency(quote?.change, currency, 2)}{' '}
            ({formatPercent(quote?.changePercentage, { alreadyPercent: true })})
          </div>
          {quote?.timestamp && (
            <div className="text-[10px] text-text-tertiary mt-0.5">
              Mis à jour {formatDateRelative(new Date(quote.timestamp * 1000))}
            </div>
          )}
        </div>

        {/* Zone 3 - Range 52 semaines + volume */}
        <div className="col-span-3">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-xxs uppercase tracking-wider text-text-tertiary">
                Plus bas 52S
              </div>
              <div className="font-mono text-sm text-text-primary font-tabular mt-1">
                {formatCurrency(quote?.yearLow, currency)}
              </div>
            </div>
            <div>
              <div className="text-xxs uppercase tracking-wider text-text-tertiary">
                Plus haut 52S
              </div>
              <div className="font-mono text-sm text-text-primary font-tabular mt-1">
                {formatCurrency(quote?.yearHigh, currency)}
              </div>
            </div>
            <div>
              <div className="text-xxs uppercase tracking-wider text-text-tertiary">
                Volume jour
              </div>
              <div className="font-mono text-sm text-text-primary font-tabular mt-1">
                {formatLargeNumber(quote?.volume, '')}
              </div>
            </div>
          </div>
        </div>

        {/* Zone 4 - KPI flash */}
        <div className="col-span-2 grid grid-cols-2 gap-3">
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">
              Market Cap
            </div>
            <div className="font-mono text-lg font-semibold text-text-primary font-tabular mt-1">
              {formatLargeNumber(quote?.marketCap, cashSymbol)}
            </div>
          </div>
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary">
              P/E TTM
            </div>
            <div className="font-mono text-lg font-semibold text-text-primary font-tabular mt-1">
              {quote?.peTtm ? formatNumber(quote.peTtm, 1) : '—'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
