import {
  currencyBasisView,
  depthView,
  provenanceView,
  refusalView,
} from './nonUsCoverage.js';
import { peerSizeView, peersSelectionView } from './peersSelection.js';
import { eurEquivalentView } from './eurEquivalent.js';
import { extractBlockChanges } from './blockChanges.js';
import { circularView } from './proxyCircular.js';
import { meetingVotesView } from './meetingVotes.js';
import { dayOf, nextExDividend, todayOf } from './dividendCalendar.js';
import { proxyContestsView } from './proxyContests.js';
import { sessionCloseLines } from './sessionClose.js';
import { formatDateShort } from './date.js';
import { absentIncomeLines, absentLineNote } from '../components/fundamentals/absentLinesLabels.js';

export function unwrapTickerData(response) {
  if (!response || !response.data) return null;
  const d = response.data;
  if (Array.isArray(d)) return d[0] || null;
  return d;
}

export function pick(obj, ...keys) {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (val !== null && val !== undefined && val !== '') return val;
  }
  return null;
}

export function extractProfile(response) {
  const d = unwrapTickerData(response);
  if (!d) return null;
  return {
    symbol: pick(d, 'symbol'),
    companyName: pick(d, 'companyName', 'longName', 'shortName'),
    sector: pick(d, 'sector'),
    industry: pick(d, 'industry'),
    country: pick(d, 'country'),
    // DEUX DEVISES, ET ELLES DIFFÈRENT RÉELLEMENT.
    //
    // `currency` est la devise de COTATION, `financialCurrency` celle de
    // PUBLICATION des comptes. Mesuré le 2026-09-17 : RIO.L cote en `GBp`
    // (pence) et publie en `USD` ; AIXA.DE a les deux en `EUR` ; AAPL, servi
    // par FMP, ne porte que `currency: "USD"`.
    //
    // `currency` garde son repli sur `financialCurrency` — une source qui ne
    // sert que celle-ci vaut mieux que rien pour un prix. Mais la devise de
    // publication est désormais EXPOSÉE à part, parce que l'écraser obligeait
    // les écrans de comptes à étiqueter un chiffre publié en dollars avec la
    // devise de cotation : sur RIO.L, du pence sur des dollars.
    currency: pick(d, 'currency', 'financialCurrency'),
    financialCurrency: pick(d, 'financialCurrency'),
    exchange: pick(d, 'exchange', 'fullExchangeName', 'exchangeFullName'),
    image: pick(d, 'image'),
    ceo: pick(d, 'ceo'),
    description: pick(d, 'description', 'longBusinessSummary'),
    employees: pick(d, 'fullTimeEmployees'),
    website: pick(d, 'website'),
    ipoDate: pick(d, 'ipoDate', 'firstTradeDateMilliseconds'),
    // Identité déclarée à la SEC (back #264) : servie sur l'ENVELOPPE, à côté
    // de `data`, jamais dedans — `data` garde la forme de sa source. `Served`
    // distingue un serveur d'avant #264 (clé absente) d'un bloc `null` dont
    // la raison est servie. Lu par `secEntityView`.
    secEntityServed: Object.prototype.hasOwnProperty.call(response, 'sec_entity'),
    secEntity: response.sec_entity ?? null,
    secEntityUnavailableReason: response.sec_entity_unavailable_reason ?? null,
    // Place, fuseau et première séance (back #337) : sur l'ENVELOPPE aussi,
    // lus dans `.info` quelle que soit la source de `data`. Même règle que
    // `sec_entity` ; lu par `listingView`.
    listingServed: Object.prototype.hasOwnProperty.call(response, 'listing'),
    listing: response.listing ?? null,
    listingUnavailableReason: response.listing_unavailable_reason ?? null,
  };
}

export function extractQuote(response) {
  const d = unwrapTickerData(response);
  if (!d) return null;
  return {
    price: pick(d, 'price', 'currentPrice', 'regularMarketPrice'),
    change: pick(d, 'change', 'regularMarketChange'),
    changePercentage: pick(d, 'changePercentage', 'regularMarketChangePercent'),
    marketCap: pick(d, 'marketCap'),
    yearHigh: pick(d, 'yearHigh', 'fiftyTwoWeekHigh'),
    yearLow: pick(d, 'yearLow', 'fiftyTwoWeekLow'),
    // Clôtures ou séance (back D133), lu par `yearRangeLine`.
    yearRangeBasis: pick(d, 'high_low_52w_basis'),
    yearRangeBasisReason: pick(d, 'high_low_52w_basis_unavailable_reason'),
    priceAvg50: pick(d, 'priceAvg50', 'fiftyDayAverage'),
    priceAvg200: pick(d, 'priceAvg200', 'twoHundredDayAverage'),
    volume: pick(d, 'volume', 'regularMarketVolume'),
    avgVolume: pick(d, 'averageVolume', 'averageDailyVolume3Month'),
    // PAS DE P/E ICI, ET C'EST VOULU. `/quote` sert la forme FMP quelle que
    // soit la source, et cette forme n'a aucun champ de P/E : mesuré le
    // 2026-11-16 sur AAPL et EOG en production. Un `peTtm` lu ici valait donc
    // `null` partout, et l'en-tête de la fiche affichait « — » quand la carte
    // Synthèse, qui lit `/ratios`, affichait 39,7. Le P/E se lit dans
    // `extractRatios`, une seule source pour tout l'écran (`check:header-pe`).
    timestamp: pick(d, 'timestamp', 'regularMarketTime'),
    // Qui a répondu et l'heure du cours (F72) ; la voie FMP ne sert pas l'heure.
    source: response.source ?? null,
    pricedAt: pick(d, 'priced_at'),
    // Veille comparée au plan des divisions (back D143-1), voie yfinance seule.
    previousCloseCheck: pick(d, 'previous_close_check'),
  };
}

/**
 * La phrase qui remplace la variation du jour quand le serveur l'a retirée : la
 * source comparait encore au cours d'avant la division (`SPAL.NS`, −78,25 %
 * affichés). Tout autre statut ne retire rien : `null`.
 */
export function previousCloseNotice(check) {
  if (check?.status !== 'previous_close_not_split_adjusted') return null;
  const event = check.split_ratio < 1 ? 'le regroupement' : 'la division';
  const day = check.split_day ? ` du ${formatDateShort(check.split_day)}` : '';
  return `Variation du jour non affichée : la source compare encore au cours d’avant ${event} d’actions${day}.`;
}

export function extractOHLCV(response) {
  if (!response || !response.data) return [];
  const d = response.data;
  let rows = [];

  if (d.historical && Array.isArray(d.historical)) {
    rows = d.historical.map((row) => ({
      date: row.date,
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: row.volume,
    }));
  } else if (Array.isArray(d)) {
    rows = d.map((row) => ({
      date: row.Date || row.date,
      open: row.Open ?? row.open,
      high: row.High ?? row.high,
      low: row.Low ?? row.low,
      close: row.Close ?? row.close,
      volume: row.Volume ?? row.volume,
    }));
  }

  rows.sort((a, b) => {
    const dateA =
      typeof a.date === 'string' ? a.date : new Date(a.date).toISOString();
    const dateB =
      typeof b.date === 'string' ? b.date : new Date(b.date).toISOString();
    return dateA.localeCompare(dateB);
  });

  return rows;
}

// L'unité de la dette / fonds propres se lit sur la CLÉ, jamais sur la valeur
// (F82) : `debtEquityRatio` est un ratio, `debtToEquity` de yfinance toujours un
// pourcentage. Deviné « au-dessus de 5 », TTAN (2,877 servi, 0,03 vrai)
// s'affichait 2,88.
function debtEquityRatio(d) {
  const ratio = pick(d, 'debtEquityRatio');
  if (ratio !== null) return ratio;
  const percent = pick(d, 'debtToEquity');
  return percent === null ? null : percent / 100;
}

// Z2-6 / Z5-5 : sur la voie de secours FMP, le rendement du dividende et les
// deux multiples de valeur d'entreprise ne se lisent pas. Le back écrit lui-même
// que les unités de FMP « n'ont jamais été mesurées » (`ratio_units.py` : `/ratios`
// y sort 0 fois sur 7 depuis le 2026-09-14) ; le front les lisait pourtant comme
// ceux de Yahoo — un rendement en pourcentage alors que FMP sert des fractions
// (100 fois trop petit), et `enterpriseValueMultiple`, le multiple d'EBITDA de FMP,
// sous « EV/Revenue ». Rien n'est converti : ces trois champs restent absents,
// nommés dans `unmeasuredUnits`, et l'écran le dit.
const FMP_UNMEASURED = ['dividendYield', 'evEbitda', 'evRevenue'];

export function extractRatios(response) {
  const d = unwrapTickerData(response);
  if (!d) return null;
  const unmeasured = response?.source === 'fmp';
  const read = (field, value) => (unmeasured && FMP_UNMEASURED.includes(field) ? null : value);
  return {
    unmeasuredUnits: unmeasured ? FMP_UNMEASURED : [],
    peTtm: pick(d, 'priceEarningsRatio', 'peRatio', 'trailingPE', 'pe'),
    peForward: pick(d, 'forwardPE'),
    pb: pick(d, 'priceToBookRatio', 'priceToBook', 'pb'),
    ps: pick(d, 'priceToSalesRatio', 'priceToSalesTrailing12Months', 'ps'),
    peg: pick(d, 'priceEarningsToGrowthRatio', 'pegRatio'),
    evEbitda: read('evEbitda', pick(d, 'enterpriseValueOverEBITDA', 'enterpriseToEbitda')),
    evRevenue: read('evRevenue', pick(d, 'enterpriseValueMultiple', 'enterpriseToRevenue')),

    roe: pick(d, 'returnOnEquity', 'roe'),
    roa: pick(d, 'returnOnAssets', 'roa'),
    roic: pick(d, 'returnOnCapitalEmployed', 'returnOnCapital', 'roic'),
    grossMargin: pick(d, 'grossProfitMargin', 'grossMargins'),
    operatingMargin: pick(d, 'operatingProfitMargin', 'operatingMargins'),
    netMargin: pick(d, 'netProfitMargin', 'netMargin', 'profitMargins'),

    debtEquity: debtEquityRatio(d),
    currentRatio: pick(d, 'currentRatio'),
    quickRatio: pick(d, 'quickRatio'),
    debtEbitda: pick(d, 'netDebtToEBITDA'),
    interestCoverage: pick(d, 'interestCoverage'),

    dividendYield: read('dividendYield', pick(d, 'dividendYield')),
    payoutRatio: pick(d, 'payoutRatio'),
    dividendPerShare: pick(d, 'dividendPerShareTTM', 'lastDividend'),

    beta: pick(d, 'beta'),

    // R9-2 : le bloc des montants (back #274), passé TEL QUEL à
    // `infoAmountsView`. `undefined` (clé absente : voie FMP, back d'avant
    // #274) n'est pas `null` : le lecteur dit lequel des deux.
    source: response?.source ?? null,
    amounts: d.amounts,
    currencyCheck: d.currency_check ?? null,
  };
}

// `extractAnalystEstimates` (v1) est supprimée — É6 du rapport d'audit.
// Elle n'était importée nulle part depuis l'arrivée de la V2, et elle portait
// un piège : `priceTargetAvg: pick(recent, 'estimatedRevenueAvg')`, soit un
// CHIFFRE D'AFFAIRES mappé sur un OBJECTIF DE COURS. Sur AAPL cela aurait
// affiché 664 milliards de dollars comme cible. Deux protections accidentelles
// la rendaient inoffensive — aucun appelant, et `estimatedRevenueAvg` est un
// nom d'ère FMP `/api/v3` que `/stable/` ne rend plus. Il suffisait qu'un
// import soit rétabli pour l'amorcer.

export function extractRevenueGrowthYoY(fundamentalsResponse) {
  if (!fundamentalsResponse || !fundamentalsResponse.data) return null;
  const d = fundamentalsResponse.data;

  if (d.income && typeof d.income === 'object' && !Array.isArray(d.income)) {
    const revenueKeys = [
      'Total Revenue',
      'Revenue',
      'Operating Revenue',
      'TotalRevenue',
    ];
    let revenueDict = null;
    for (const key of revenueKeys) {
      if (d.income[key]) {
        revenueDict = d.income[key];
        break;
      }
    }
    if (!revenueDict) return null;

    const entries = Object.entries(revenueDict)
      .filter(([, value]) => value !== null && value !== undefined)
      .sort((a, b) => b[0].localeCompare(a[0]));

    if (entries.length < 2) return null;
    const recent = entries[0][1];
    const previous = entries[1][1];
    if (!recent || !previous || previous === 0) return null;

    return (recent - previous) / previous;
  }

  if (Array.isArray(d) && d.length >= 2) {
    const recent = d[0]?.revenue;
    const previous = d[1]?.revenue;
    if (recent && previous && previous !== 0) {
      return (recent - previous) / previous;
    }
  }

  return null;
}

// La plus proche à venir, le jour même compris. Finnhub rend les lignes de la
// plus lointaine à la plus ancienne : la première reçue annonçait mars 2027 sur
// TTAN au lieu du 03/12/2026. Les dates sont comparées comme des jours
// (`AAAA-MM-JJ`, jour du lecteur), jamais comme des instants.
function nextEarningsRow(rows) {
  if (!Array.isArray(rows)) return null;
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
  const day = (row) => String(row['Earnings Date'] ?? row.date ?? '').slice(0, 10);
  return rows
    .filter((row) => day(row) >= today)
    .sort((a, b) => day(a).localeCompare(day(b)))[0] ?? null;
}

// F170 : `/earnings-calendar` sert l'estimation du BPA sous `estimatedEarning` et
// celle du chiffre d'affaires sous `revenueEstimate` (relevé au MCP le 2026-12-28
// sur EOG) ; les cartes lisaient `epsEstimated` / `revenueEstimated`, noms de la
// route des surprises, donc « — » sur tous les titres US. Les anciens noms restent
// lus : `/earnings-surprises` (FMP) les sert encore. `??` : un zéro est une mesure.
function earningsEstimates(row) {
  return {
    eps: row.estimatedEarning ?? row.epsEstimated ?? null,
    revenue: row.revenueEstimate ?? row.revenueEstimated ?? null,
  };
}

export function extractNextEarnings(response) {
  const next = nextEarningsRow(response?.data);
  if (!next) return null;
  const { eps, revenue } = earningsEstimates(next);
  return {
    date: pick(next, 'date', 'Earnings Date'),
    eps,
    revenue,
  };
}

export function extractNextDividend(response, now = new Date()) {
  if (!response || !response.data) return null;
  const d = response.data;

  const dividends = d.dividends || (Array.isArray(d) ? d : []);
  if (!Array.isArray(dividends) || dividends.length === 0) return null;

  // Le plus proche à venir, comparé au JOUR : un détachement du jour en fait
  // partie (F165, Z6-5).
  const next = nextExDividend(
    dividends.map((div) => ({ ...div, date: div.date || div.exDividendDate })),
    todayOf(now)
  );
  if (!next) return null;
  return {
    exDate: pick(next, 'date', 'exDividendDate'),
    paymentDate: pick(next, 'paymentDate'),
    amount: pick(next, 'dividend', 'adjDividend', 'amount'),
  };
}

// F37 : côté yfinance, l'historique est un dict date → montant, passé seulement.
// Le détachement annoncé vient de `/calendar-dates` (lecture `readCalendarDates`),
// retenu sur `is_upcoming: true` seul. Cette route ne sert aucun montant, et le
// dernier versé n'est pas celui qui vient.
export function announcedExDividend(calendar) {
  if (calendar?.exDividend?.upcoming !== true) return null;
  const source = calendar.source === 'yfinance' ? 'Yahoo Finance' : calendar.source;
  return {
    exDate: calendar.exDividend.date,
    amount: null,
    sourceNote: `Date annoncée, lue au calendrier de ${source} ; montant non servi`,
  };
}

export function extractNews(response, limit = 3) {
  if (!response || !response.data) return [];
  const d = response.data;
  if (!Array.isArray(d)) return [];

  return d
    .slice(0, limit)
    .map((item) => {
      if (item && item.content) {
        const c = item.content;
        return {
          title: c.title,
          source: c.provider?.displayName,
          publishedDate: c.pubDate || c.displayTime,
          url:
            c.clickThroughUrl?.url ||
            c.canonicalUrl?.url ||
            c.previewUrl ||
            null,
        };
      }
      return {
        title: pick(item, 'title'),
        source: pick(item, 'site', 'publisher'),
        publishedDate: pick(item, 'publishedDate', 'date'),
        url: pick(item, 'url', 'link'),
      };
    })
    .filter((n) => n.title);
}

export function normalizeFundamentals(response) {
  if (!response || !response.data) return null;
  const d = response.data;

  const isFMP = Array.isArray(d.income);
  if (isFMP) return normalizeFundamentalsFMP(d);
  return normalizeFundamentalsYF(d, absentIncomeLines(response));
}

function normalizeFundamentalsFMP(d) {
  const incomeArr = d.income || [];
  const balanceArr = d.balance_sheet || [];
  const cashflowArr = d.cashflow || [];

  const years = incomeArr
    .map((row) => String(row.calendarYear || row.date?.slice(0, 4)))
    .filter(Boolean)
    .slice(0, 5);

  const buildRow = (label, key, source) => {
    const values = {};
    source.forEach((row) => {
      const y = String(row.calendarYear || row.date?.slice(0, 4));
      if (years.includes(y) && row[key] !== null && row[key] !== undefined) {
        values[y] = row[key];
      }
    });
    return { label, values };
  };

  const income = [
    buildRow("Chiffre d'affaires", 'revenue', incomeArr),
    buildRow('Coût des ventes', 'costOfRevenue', incomeArr),
    buildRow('Marge brute', 'grossProfit', incomeArr),
    buildRow("Charges d'exploitation", 'operatingExpenses', incomeArr),
    buildRow('R&D', 'researchAndDevelopmentExpenses', incomeArr),
    buildRow('Résultat opérationnel', 'operatingIncome', incomeArr),
    buildRow('EBITDA', 'ebitda', incomeArr),
    buildRow('Résultat net', 'netIncome', incomeArr),
    buildRow('EPS basic', 'eps', incomeArr),
    buildRow('EPS dilué', 'epsdiluted', incomeArr),
  ];

  const balance = [
    buildRow('Total actifs', 'totalAssets', balanceArr),
    buildRow('Cash & équivalents', 'cashAndCashEquivalents', balanceArr),
    buildRow('Investissements CT', 'shortTermInvestments', balanceArr),
    buildRow('Créances clients', 'netReceivables', balanceArr),
    buildRow('Stocks', 'inventory', balanceArr),
    buildRow('Total passifs', 'totalLiabilities', balanceArr),
    buildRow('Dette court terme', 'shortTermDebt', balanceArr),
    buildRow('Dette long terme', 'longTermDebt', balanceArr),
    buildRow('Dette totale', 'totalDebt', balanceArr),
    buildRow('Capitaux propres', 'totalStockholdersEquity', balanceArr),
  ];

  const cashflow = [
    buildRow("Flux d'exploitation (OCF)", 'operatingCashFlow', cashflowArr),
    buildRow('CapEx', 'capitalExpenditure', cashflowArr),
    buildRow('Free Cash Flow', 'freeCashFlow', cashflowArr),
    buildRow("Flux d'investissement", 'netCashUsedForInvestingActivites', cashflowArr),
    buildRow('Dividendes versés', 'dividendsPaid', cashflowArr),
    buildRow("Rachat d'actions", 'commonStockRepurchased', cashflowArr),
    buildRow('Flux de financement', 'netCashUsedProvidedByFinancingActivities', cashflowArr),
  ];

  const incomeFiltered = income.filter((r) => Object.keys(r.values).length > 0);
  const balanceFiltered = balance.filter((r) => Object.keys(r.values).length > 0);
  const cashflowFiltered = cashflow.filter((r) => Object.keys(r.values).length > 0);

  const completeYears = filterCompleteYears(
    years,
    incomeFiltered,
    balanceFiltered,
    cashflowFiltered
  );

  return {
    years: completeYears,
    income: incomeFiltered,
    balance: balanceFiltered,
    cashflow: cashflowFiltered,
  };
}

function filterCompleteYears(years, incomeRows, balanceRows, cashflowRows) {
  const revenueRow = incomeRows.find((r) => r.label === "Chiffre d'affaires");
  const netIncomeRow = incomeRows.find((r) => r.label === 'Résultat net');
  const totalAssetsRow = balanceRows.find((r) => r.label === 'Total actifs');
  const ocfRow = cashflowRows.find(
    (r) => r.label === "Flux d'exploitation (OCF)"
  );

  return years.filter((year) => {
    const hasValue = (row) =>
      row &&
      row.values[year] !== null &&
      row.values[year] !== undefined;
    return (
      hasValue(revenueRow) ||
      hasValue(netIncomeRow) ||
      hasValue(totalAssetsRow) ||
      hasValue(ocfRow)
    );
  });
}

// `absentLines` : `absent_lines.income` du back (D236-3), ou `null`. Une ligne
// sans valeur disparaît du tableau, SAUF si le back la nomme : elle reste,
// vide, avec sa phrase (F160) — sinon le chiffre d'affaires d'EOG s'effaçait
// sans un mot depuis que Yahoo ne le sert plus.
function normalizeFundamentalsYF(d, absentLines = null) {
  const income = d.income || {};
  const balance = d.balance_sheet || {};
  const cashflow = d.cashflow || {};

  const allDates = new Set();
  Object.values(income).forEach((metric) => {
    if (typeof metric === 'object' && metric !== null) {
      Object.keys(metric).forEach((date) => allDates.add(date));
    }
  });
  const sortedDates = Array.from(allDates)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 5);
  const years = sortedDates.map((dt) => dt.slice(0, 4));

  const buildRow = (label, yfKey, source) => {
    const metric = source[yfKey];
    const values = {};
    if (metric && typeof metric === 'object') {
      sortedDates.forEach((date, i) => {
        const year = years[i];
        const val = metric[date];
        if (val !== null && val !== undefined) values[year] = val;
      });
    }
    if (Object.keys(values).length === 0 && source === income && absentLines?.includes(yfKey)) {
      return { label, values, absentNote: absentLineNote(yfKey) };
    }
    return { label, values };
  };

  const incomeRows = [
    buildRow("Chiffre d'affaires", 'Total Revenue', income),
    buildRow('Coût des ventes', 'Cost Of Revenue', income),
    buildRow('Marge brute', 'Gross Profit', income),
    buildRow("Charges d'exploitation", 'Operating Expense', income),
    buildRow('R&D', 'Research And Development', income),
    buildRow('Résultat opérationnel', 'Operating Income', income),
    buildRow('EBITDA', 'EBITDA', income),
    buildRow('Résultat net', 'Net Income', income),
    buildRow('EPS basic', 'Basic EPS', income),
    buildRow('EPS dilué', 'Diluted EPS', income),
  ];

  const balanceRows = [
    buildRow('Total actifs', 'Total Assets', balance),
    buildRow('Cash & équivalents', 'Cash And Cash Equivalents', balance),
    buildRow('Investissements CT', 'Other Short Term Investments', balance),
    buildRow('Créances clients', 'Accounts Receivable', balance),
    buildRow('Stocks', 'Inventory', balance),
    buildRow('Total passifs', 'Total Liabilities Net Minority Interest', balance),
    buildRow('Dette court terme', 'Current Debt', balance),
    buildRow('Dette long terme', 'Long Term Debt', balance),
    buildRow('Dette totale', 'Total Debt', balance),
    buildRow('Capitaux propres', 'Stockholders Equity', balance),
  ];

  const cashflowRows = [
    buildRow("Flux d'exploitation (OCF)", 'Operating Cash Flow', cashflow),
    buildRow('CapEx', 'Capital Expenditure', cashflow),
    buildRow('Free Cash Flow', 'Free Cash Flow', cashflow),
    buildRow("Flux d'investissement", 'Investing Cash Flow', cashflow),
    buildRow('Dividendes versés', 'Cash Dividends Paid', cashflow),
    buildRow("Rachat d'actions", 'Repurchase Of Capital Stock', cashflow),
    buildRow('Flux de financement', 'Financing Cash Flow', cashflow),
  ];

  const incomeFiltered = incomeRows.filter((r) => Object.keys(r.values).length > 0 || r.absentNote);
  const balanceFiltered = balanceRows.filter((r) => Object.keys(r.values).length > 0);
  const cashflowFiltered = cashflowRows.filter((r) => Object.keys(r.values).length > 0);

  const completeYears = filterCompleteYears(
    years,
    incomeFiltered,
    balanceFiltered,
    cashflowFiltered
  );

  return {
    years: completeYears,
    income: incomeFiltered,
    balance: balanceFiltered,
    cashflow: cashflowFiltered,
  };
}

// La carte « Dividendes » (F84). Les deux formes de la route passent par
// `extractDividendsList` : Yahoo sert un dictionnaire date → montant, que la
// lecture par liste seule laissait de côté (carte vide sur EOG).
export function computeDividendStats(dividendsResponse, now = new Date()) {
  // Du plus récent au plus ancien, détachés seulement : un dividende annoncé
  // par FMP (date future) n'est ni « le dernier » ni un versement compté (F165).
  const today = todayOf(now);
  const list = extractDividendsList(dividendsResponse)?.filter((d) => dayOf(d.date) <= today);
  if (!list || list.length === 0) return null;

  const byYear = {};
  list.forEach((d) => {
    const year = Number(d.date.slice(0, 4));
    byYear[year] = (byYear[year] ?? 0) + d.amount;
  });

  // L'année en cours n'est pas finie : sans versement, elle n'interrompt rien.
  const currentYear = now.getFullYear();
  let yearsConsecutive = 0;
  for (let y = byYear[currentYear] ? currentYear : currentYear - 1; byYear[y]; y--) {
    yearsConsecutive++;
  }

  // Croissance entre deux années TERMINÉES : l'année en cours comme arrivée
  // donnait -14,2 % par an sur EOG, contre +22,8 % de 2020 à 2025. L'année de
  // départ doit suivre la première de l'historique, qui peut être entamée.
  const toYear = currentYear - 1;
  const fromYear = toYear - 5;
  const firstYear = Number(list[list.length - 1].date.slice(0, 4));
  const growth5Y =
    firstYear < fromYear && byYear[fromYear] && byYear[toYear]
      ? {
          fromYear,
          toYear,
          fromAmount: byYear[fromYear],
          toAmount: byYear[toYear],
          rate: Math.pow(byYear[toYear] / byYear[fromYear], 1 / 5) - 1,
        }
      : null;

  return {
    yearsConsecutive,
    growth5Y,
    lastExDate: list[0].date,
    lastAmount: list[0].amount,
  };
}

function getInsiderTransactionType(item) {
  const raw = item.type ?? item.Text ?? item.text ?? '';
  const text = String(raw).toLowerCase();
  if (text.includes('sale') || text === 'sell') return 'SELL';
  if (text.includes('purchase') || text.includes('buy')) return 'BUY';
  if (text.includes('gift')) return 'GIFT';
  return 'GRANT';
}

export function extractInsiderTransactions(response, limit = 30) {
  const empty = { source: null, transactions: [], signal: null };
  if (!response) return empty;
  // Hors couverture SEC (non-US) : laisser passer le marqueur pour que le
  // composant affiche le message du back plutôt qu'une erreur.
  if (response.unavailable) {
    return { ...empty, unavailable: true, detail: response.detail ?? null };
  }
  if (!response.data) return empty;
  const source = response.source ?? null;
  if (source !== 'edgar' || typeof response.data !== 'object' || Array.isArray(response.data)) {
    return { source, transactions: [], signal: null };
  }
  const txs = Array.isArray(response.data.transactions) ? response.data.transactions : [];
  const signal = response.data.signal ?? null;

  const transactions = txs
    .map((item) => ({
      date: item.date ?? null,
      insider: item.insider ?? null,
      position: item.position || item.title || '',
      type: getInsiderTransactionType(item),
      shares: item.shares ?? null,
      price: item.price ?? null,
      value: item.value ?? null,
      security_title: item.security_title || '',
      besidePlan: item.beside_plan_purchase === true,
    }))
    .filter((row) => row.date && row.insider)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  // Compté AVANT la coupe à `limit` : c'est le dénominateur du compte servi
  // `n_purchase_beside_plan`, qui porte sur tous les achats (F123).
  const purchaseCount = transactions.filter((row) => row.type === 'BUY').length;

  return { source, transactions: transactions.slice(0, limit), signal, purchaseCount };
}

export function computeInsiderStats(transactions, days = 180) {
  if (!transactions || transactions.length === 0) return null;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);

  const recent = transactions.filter((t) => new Date(t.date) >= cutoff);
  if (recent.length === 0) return null;

  let buyCount = 0;
  let sellCount = 0;
  let giftCount = 0;
  let grantCount = 0;
  let totalBuyValue = 0;
  let totalSellValue = 0;

  recent.forEach((t) => {
    if (t.type === 'BUY') {
      buyCount++;
      if (t.value && t.value > 0) totalBuyValue += t.value;
    } else if (t.type === 'SELL') {
      sellCount++;
      if (t.value && t.value > 0) totalSellValue += t.value;
    } else if (t.type === 'GIFT') {
      giftCount++;
    } else {
      grantCount++;
    }
  });

  return {
    totalCount: recent.length,
    buyCount,
    sellCount,
    giftCount,
    grantCount,
    totalBuyValue,
    totalSellValue,
    netActivity: totalBuyValue - totalSellValue,
  };
}

// Contrat back holders v2 : breadth institutionnelle 13F pré-calculée
// (`source: sec_bulk`) + top détenteurs yfinance.
//
// `pct_out` est une FRACTION (0,1057 = 10,57 %) alors que
// `institutional_ownership_pct` est déjà un POURCENTAGE (98,022) : les deux ne
// se formatent pas pareil, d'où `alreadyPercent` différent côté composants.
export function extractHolders(response) {
  if (!response) return null;
  if (response.unavailable) {
    return { unavailable: true, detail: response.detail ?? null };
  }
  if (!response.data) return null;

  const d = response.data;
  const aggregate = d.aggregate ?? {};

  const normalizeHolder = (item) => ({
    holder: item.holder || '',
    pctOut: item.pct_out ?? null,
    shares: item.shares ?? null,
    valueUsd: item.value_usd ?? null,
    dateReported: item.date_reported ?? null,
    source: item.source ?? null,
  });

  return {
    source: response.source ?? null,
    asOfQuarter: d.as_of_quarter ?? null,
    asOfSourceDataset: d.as_of_source_dataset ?? null,
    snapshotDate: d.snapshot_date ?? null,
    signal: d.signal ?? null,
    aggregate: {
      institutionalOwnershipPct: aggregate.institutional_ownership_pct ?? null,
      investorsHolding: aggregate.investors_holding ?? null,
      previousInvestorsHolding: aggregate.previous_investors_holding ?? null,
      investorsHoldingChangeQoq: aggregate.investors_holding_change_qoq ?? null,
      sources: aggregate.sources ?? {},
    },
    institutional: Array.isArray(d.top_holders)
      ? d.top_holders.map(normalizeHolder).filter((h) => h.holder)
      : [],
    mutualfund: Array.isArray(d.top_mutual_funds)
      ? d.top_mutual_funds.map(normalizeHolder).filter((h) => h.holder)
      : [],
  };
}

// Un seul chemin : `/analyst-estimates` ne sert que des PRÉVISIONS DE
// CHIFFRES, en forme FMP quelle que soit la source — FMP puis yfinance aux
// États-Unis, yfinance seul ailleurs (back `feat/analysts-yfinance`). La
// branche `isYFRecommendations` a disparu avec la cause qui l'avait rendue
// nécessaire.
//
// Elle existait parce que le back servait, sous une même famille, deux données
// différentes selon la source : des prévisions de chiffres chez FMP, un
// comptage d'avis chez yfinance. Ce front devait les distinguer en reniflant
// la forme des lignes. Le comptage a désormais sa propre famille — voir
// `extractRecommendations` — et le reniflage n'a plus d'objet.
//
// `unavailable` traverse sans être interprété : `fetchTickerAnalystEstimates`
// le pose sur un 404 `data_unavailable` comme sur un 503, et c'est l'onglet
// qui décide de l'affichage.
export function extractAnalystEstimatesV2(response) {
  if (!response) return null;
  if (response.unavailable) return response;

  const d = response.data;
  if (!Array.isArray(d) || d.length === 0) return null;

  // `source` et les clés additives du chemin yfinance (back
  // `normalize.YF_ESTIMATE_EXTRA_KEYS`) traversent : `reportedCurrency` est la
  // devise des montants (RIO.L cote en GBp et prévoit en USD), `periodLabel`
  // dit quel exercice la source considère en cours. Absentes chez FMP, elles
  // valent `null` — jamais une valeur inventée.
  return {
    type: 'forward',
    source: response.source ?? null,
    rows: d
      .map((row) => ({
        year: row.date ? String(row.date).slice(0, 4) : null,
        date: row.date,
        revenueAvg: row.revenueAvg ?? null,
        revenueLow: row.revenueLow ?? null,
        revenueHigh: row.revenueHigh ?? null,
        epsAvg: row.epsAvg ?? null,
        epsLow: row.epsLow ?? null,
        epsHigh: row.epsHigh ?? null,
        ebitdaAvg: row.ebitdaAvg ?? null,
        netIncomeAvg: row.netIncomeAvg ?? null,
        numAnalystsRevenue: row.numAnalystsRevenue ?? null,
        numAnalystsEps: row.numAnalystsEps ?? null,
        periodLabel: row.periodLabel ?? null,
        sourcePeriodEnd: row.sourcePeriodEnd ?? null,
        yearAgoEps: row.yearAgoEps ?? null,
        yearAgoRevenue: row.yearAgoRevenue ?? null,
        reportedCurrency: row.reportedCurrency ?? null,
        // F163-2 : le back sert la devise du BPA et celle du chiffre d'affaires
        // séparément (`null` = Yahoo ne la donne pas, « ne pas en supposer une »).
        earningsCurrency: row.earningsCurrency ?? null,
        revenueCurrency: row.revenueCurrency ?? null,
      }))
      .filter((r) => r.year)
      .sort((a, b) => a.year.localeCompare(b.year)),
  };
}

// Famille `recommendations` (back #38) : un comptage d'avis par période.
//
// La PROFONDEUR dépend de la source et ne se fabrique pas : 4 périodes
// (`0m`, `-1m`, `-2m`, `-3m`) quand yfinance répond, 1 seule (`0m`) quand FMP
// prend la main. Le back ne comble pas l'écart, ce front non plus — afficher
// trois périodes identiques laisserait croire à un consensus stable sur trois
// mois qui n'a jamais été mesuré.
//
// `null ≠ 0` : les comptages sont relayés TELS QUELS. Pas de `|| 0`, qui
// écraserait une donnée absente en « zéro analyste » — EOG a réellement zéro
// vendeur sur les quatre périodes, et ce zéro-là est une mesure.
export function extractRecommendations(response) {
  if (!response) return null;
  const d = response.data;
  if (!Array.isArray(d) || d.length === 0) return null;

  const rows = d
    .filter((row) => row && row.period)
    .map((row) => ({
      period: row.period,
      strongBuy: row.strongBuy ?? null,
      buy: row.buy ?? null,
      hold: row.hold ?? null,
      sell: row.sell ?? null,
      strongSell: row.strongSell ?? null,
      consensus: row.consensus ?? null,
    }));
  if (rows.length === 0) return null;

  const latest = rows.find((r) => r.period === '0m') || rows[0];
  return {
    source: response.source ?? null,
    rows,
    latest,
    hasTrend: rows.length > 1,
  };
}

export function extractEarningsSurprises(response, limit = 12) {
  if (!response || !response.data) return [];
  const d = response.data;
  if (!Array.isArray(d) || d.length === 0) return [];

  return d
    .map((row) => {
      if (row['Earnings Date'] !== undefined) {
        const estimate = row['EPS Estimate'];
        const actual = row['Reported EPS'];
        const surprise = row['Surprise(%)'];
        return {
          date: row['Earnings Date'],
          epsEstimated: estimate,
          epsActual: actual,
          revenueEstimated: null,
          revenueActual: null,
          surprisePct:
            surprise !== null && surprise !== undefined
              ? surprise / 100
              : actual && estimate && estimate !== 0
              ? (actual - estimate) / Math.abs(estimate)
              : null,
        };
      }
      return {
        date: row.date,
        epsEstimated: row.epsEstimated,
        epsActual: row.epsActual,
        revenueEstimated: row.revenueEstimated,
        revenueActual: row.revenueActual,
        surprisePct:
          row.epsActual && row.epsEstimated && row.epsEstimated !== 0
            ? (row.epsActual - row.epsEstimated) / Math.abs(row.epsEstimated)
            : null,
      };
    })
    .filter(
      (row) =>
        row.date && row.epsActual !== null && row.epsActual !== undefined
    )
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, limit);
}

// F39 : pour RIO la source n'a rien après août 2008. Au-delà de dix-huit mois
// sans publication, un taux de réussite décrirait une autre époque.
export const SURPRISES_STALE_AFTER_MONTHS = 18;

// `surprises` sort de `extractEarningsSurprises`, la plus récente en tête.
export function surprisesCoverage(surprises, now = new Date()) {
  if (!surprises || surprises.length === 0) return null;
  const newest = surprises[0].date;
  const limit = new Date(now);
  limit.setMonth(limit.getMonth() - SURPRISES_STALE_AFTER_MONTHS);
  return {
    count: surprises.length,
    newest,
    oldest: surprises[surprises.length - 1].date,
    stale: new Date(newest) < limit,
  };
}

// Les publications comparables : un publié ET un attendu. C'est le dénominateur
// du taux, et le bloc l'écrit (F89) : une ligne sans attendu ou sans publié
// n'entre pas dans le taux, et le lecteur le sait.
function comparableSurprises(surprises) {
  if (!surprises) return [];
  return surprises.filter(
    (s) =>
      s.epsActual !== null &&
      s.epsActual !== undefined &&
      s.epsEstimated !== null &&
      s.epsEstimated !== undefined
  );
}

export function beatRateSample(surprises) {
  return comparableSurprises(surprises).length;
}

export function computeBeatRate(surprises) {
  const valid = comparableSurprises(surprises);
  if (valid.length === 0) return null;
  const beats = valid.filter((s) => s.epsActual > s.epsEstimated).length;
  return beats / valid.length;
}

// `null` = non lu (aucune réponse, ou la source n'a pas rendu cette jambe) ;
// `[]` = la source a répondu sans aucun versement. Les deux ne se disent pas pareil.
export function extractDividendsList(response) {
  const d = response?.data;
  if (!d) return null;
  let raw = null;

  if (d.dividends && Array.isArray(d.dividends)) {
    // L'ajusté des divisions d'abord (F165, Z2-1) : le brut d'avant une
    // division fausserait la comparaison à un an et la croissance. Yahoo sert
    // déjà des montants ajustés.
    raw = d.dividends.map((div) => ({
      date: div.date,
      amount: parseFloat(div.adjDividend ?? div.dividend ?? 0),
      paymentDate: div.paymentDate || null,
      recordDate: div.recordDate || null,
      declarationDate: div.declarationDate || null,
      frequency: div.frequency || null,
      yield: div.yield || null,
    }));
  } else if (d.dividends && typeof d.dividends === 'object') {
    raw = Object.entries(d.dividends).map(([date, amount]) => ({
      date: date.slice(0, 10),
      amount: parseFloat(amount),
      paymentDate: null,
      recordDate: null,
      declarationDate: null,
      frequency: null,
      yield: null,
    }));
  }

  if (!raw) return null;

  return raw
    .filter((d) => d.date && d.amount > 0)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

// Z6-6 : le chemin yfinance sert un facteur flottant ; un regroupement 1 pour 10
// arrive en `0.1` et s'écrivait « 0.1:1 » (point anglais, et le sens se perd).
// Un facteur sous 1 se lit « 1:N », comme un regroupement ; décimales à la
// française, sans zéros inutiles (« 2:1 », « 1,5:1 »).
const frNumber = (n) =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);
export function splitRatioLabel(rawNumerator, rawDenominator) {
  const [numerator, denominator] = [rawNumerator, rawDenominator].map((v) =>
    v === null || v === undefined || v === '' ? NaN : Number(v),
  );
  if (![numerator, denominator].every((v) => Number.isFinite(v) && v > 0)) return '—';
  return numerator < denominator
    ? `1:${frNumber(denominator / numerator)}`
    : `${frNumber(numerator)}:${frNumber(denominator)}`;
}

export function extractSplitsList(response) {
  const d = response?.data;
  if (!d) return null;

  if (d.splits && Array.isArray(d.splits)) {
    return d.splits
      .map((s) => ({
        date: s.date,
        ratio: splitRatioLabel(s.numerator, s.denominator),
        numerator: s.numerator,
        denominator: s.denominator,
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  if (d.splits && typeof d.splits === 'object' && !Array.isArray(d.splits)) {
    return Object.entries(d.splits)
      .map(([date, ratio]) => ({
        date: date.slice(0, 10),
        ratio: splitRatioLabel(ratio, 1),
        numerator: ratio,
        denominator: 1,
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  return null;
}

export function extractNextEarningsV2(response) {
  const row = nextEarningsRow(response?.data);
  if (!row) return null;
  const next =
    row['Earnings Date'] !== undefined
      ? {
          date: row['Earnings Date'],
          epsEstimated: row['EPS Estimate'],
          revenueEstimated: null,
        }
      : {
          date: row.date,
          epsEstimated: earningsEstimates(row).eps,
          revenueEstimated: earningsEstimates(row).revenue,
        };

  const [year, month, dayOfMonth] = String(next.date).slice(0, 10).split('-').map(Number);
  const now = new Date();
  const daysUntil = Math.round(
    (Date.UTC(year, month - 1, dayOfMonth) -
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
      (1000 * 60 * 60 * 24)
  );

  return {
    date: next.date,
    epsEstimated: next.epsEstimated,
    revenueEstimated: next.revenueEstimated,
    daysUntil,
  };
}

// F36 : Finnhub ne couvre pas les places hors États-Unis ; l'historique des
// résultats sert pourtant la date à venir (AIXA.DE 2027-03-04). Une seule source,
// nommée. Le jour est celui que la source écrit : pas de conversion de fuseau.
const SURPRISES_SOURCE_NAMES = { yfinance: 'Yahoo Finance', fmp: 'FMP' };

export function extractNextEarningsFromSurprises(response) {
  const next = extractNextEarningsV2(response);
  if (!next) return null;
  const source = SURPRISES_SOURCE_NAMES[response.source] ?? response.source;
  return {
    ...next,
    date: String(next.date).slice(0, 10),
    sourceNote: `Date lue dans l’historique des résultats (${source}) : une seule source, non confirmée`,
  };
}

export function extractAnalystGrades(response) {
  if (!response || !response.data) return null;
  const d = response.data;
  if (!Array.isArray(d) || d.length === 0) return null;
  const row = d[0];
  if (!row) return null;

  const strongBuy = row.strongBuy || 0;
  const buy = row.buy || 0;
  const hold = row.hold || 0;
  const sell = row.sell || 0;
  const strongSell = row.strongSell || 0;
  const total = strongBuy + buy + hold + sell + strongSell;

  if (total === 0) return null;

  return {
    strongBuy,
    buy,
    hold,
    sell,
    strongSell,
    total,
    consensus: row.consensus || null,
  };
}

/**
 * `/peers` — la liste, et la RÈGLE qui l'a produite.
 *
 * `data` reste une LISTE depuis la PR back #123 : le bloc `selection` vit au
 * niveau de l'ENVELOPPE, à côté de `data`, et non dedans. Mesuré le 2026-09-19,
 * l'enveloppe porte `data, family, reason, selection, snapshot_date,
 * snapshot_date_source, source, symbol`. Ne pas aller chercher la sélection
 * dans les lignes : elle n'y est pas.
 *
 * Trois champs de plus par ligne — `market_cap_usd`, `market_cap_ratio` et
 * `market_cap_status`, servis `null` jusqu'ici faute de jointure — lus par le
 * même module que `/relative-valuation` (`utils/peersSelection.js`), pour qu'une
 * seule sélection ne soit pas racontée de deux façons.
 */
export function extractPeers(response) {
  if (!response) return null;

  // Symbole absent de l'univers : donnée manquante assumée, pas une erreur.
  if (response.unavailable) {
    return {
      unavailable: true,
      detail: response.detail ?? null,
      peers: [],
      source: null,
      snapshotDate: null,
      snapshotDateSource: null,
      reason: null,
      selection: peersSelectionView(null),
    };
  }

  const items = Array.isArray(response.data) ? response.data : [];
  return {
    unavailable: false,
    detail: null,
    peers: items.map((item) => ({
      symbol: item.symbol ?? null,
      name: item.name ?? null,
      sector: item.sector ?? null,
      industry: item.industry ?? null,
      // La catégorie TEXTUELLE de capitalisation (six mots) reste servie à côté
      // du MONTANT : elle couvre des lignes que le montant ne couvre pas, et
      // c'est pourquoi le back ne l'a pas retirée. Elle ne tranche plus l'ordre.
      marketCap: item.market_cap ?? null,
      mic: item.mic ?? null,
      ...peerSizeView(item),
    })),
    source: response.source ?? null,
    snapshotDate: response.snapshot_date ?? null,
    snapshotDateSource: response.snapshot_date_source ?? null,
    // Renseigné par le back quand le symbole existe mais qu'aucun pair n'est
    // calculable (industrie ou pays absent du dataset).
    reason: response.reason ?? null,
    // La règle appliquée, servie par l'enveloppe. `null` seulement quand aucun
    // candidat n'a été examiné — le `reason` ci-dessus couvre déjà ce cas.
    selection: peersSelectionView(response.selection),
  };
}


// Historique long SEC : séries annuelles XBRL, ~20 ans.
//
// La matrice est CREUSE : les années varient par concept, pas seulement entre
// tickers. EOG a 20 ans de capitaux propres mais 6 de capex, dans la même
// enveloppe 2006-2025. On construit donc les colonnes sur l'UNION des années
// réellement présentes, et chaque cellule absente vaut null — le composant
// affichera "—". Un concept entièrement absent garde sa ligne, vide.
export function extractFundamentalsLong(response) {
  if (!response) return null;
  if (response.unavailable) {
    return {
      unavailable: true,
      detail: response.detail ?? null,
      // Le refus porte SA raison, et elle n'est plus la même pour toutes les
      // familles : cf. `refusalView` dans `utils/nonUsCoverage.js`.
      refusal: refusalView(response),
    };
  }
  if (!response.data) return null;

  const d = response.data;
  const rawConcepts = d.concepts ?? {};
  const yearSet = new Set();

  const concepts = Object.entries(rawConcepts).map(([key, block]) => {
    const byYear = {};
    (block?.series ?? []).forEach((point) => {
      if (point?.year === null || point?.year === undefined) return;
      yearSet.add(point.year);
      byYear[point.year] = {
        value: point.value ?? null,
        end: point.end ?? null,
        filed: point.filed ?? null,
        form: point.form ?? null,
        tagUsed: point.tag_used ?? null,
      };
    });
    return {
      key,
      unit: block?.unit ?? null,
      periodType: block?.period_type ?? null,
      byYear,
      count: Object.keys(byYear).length,
    };
  });

  const coverage = d.coverage ?? {};
  return {
    entityName: d.entity_name ?? null,
    cik: d.cik ?? null,
    taxonomy: d.taxonomy ?? null,
    debtMaturities: d.debt_maturities ?? null,
    // La devise est celle du PAYLOAD, pas celle déduite du profil. Les deux
    // concordent sur les cas mesurés (ASML.AS EUR, RIO.L USD, AAPL USD), et
    // c'est précisément pour cela qu'il faut lire la source qui la porte : une
    // divergence future serait un chiffre publié étiqueté d'une autre devise.
    currency: d.currency ?? null,
    // Du plus récent au plus ancien, comme les tableaux existants.
    years: [...yearSet].sort((a, b) => b - a),
    concepts,
    // Provenance, profondeur et relation de devise — trois vues nulles ou
    // muettes sur le chemin SEC, donc l'écran d'un titre US est inchangé.
    provenance: provenanceView(response),
    depth: depthView(response),
    currencyBasis: currencyBasisView(response),
    // R8-2 : le taux du jour servi À CÔTÉ de `data` (back #273). Un taux, pas
    // un montant : la multiplication se fait au point d'affichage, sur les
    // seules unités que le back autorise.
    eurEquivalent: eurEquivalentView(response),
    coverage: {
      conceptsRequested: coverage.concepts_requested ?? null,
      conceptsWithData: coverage.concepts_with_data ?? null,
      missingConcepts: coverage.missing_concepts ?? [],
      unitMismatched: coverage.unit_mismatched ?? 0,
      yearsMin: coverage.years_min ?? null,
      yearsMax: coverage.years_max ?? null,
    },
  };
}

// Dépôts de propriété : blocs >5 % (13D/13G) et préavis de vente (Form 144).
export function extractOwnershipFilings(response) {
  if (!response) return null;
  if (response.unavailable) {
    return { unavailable: true, detail: response.detail ?? null };
  }
  if (!response.data) return null;

  const d = response.data;
  const counts = d.counts ?? {};
  return {
    blocks: Array.isArray(d.blocks)
      ? d.blocks.map((b) => ({
          filedDate: b.filed_date ?? null,
          form: b.form ?? null,
          schedule: b.schedule ?? null,
          intent: b.intent ?? null,
          isAmendment: Boolean(b.is_amendment),
          era: b.era ?? null,
          holder: b.holder ?? null,
          percentOfClass: b.percent_of_class ?? null,
          aggregateShares: b.aggregate_shares ?? null,
          edgarUrl: b.edgar_url ?? null,
          accessionNumber: b.accession_number ?? null,
          degraded: Boolean(b.degraded),
          degradedReason: b.degraded_reason ?? null,
        }))
      : [],
    // R16-2 : comparaison au dépôt précédent du même CIK (back #298).
    blockChanges: extractBlockChanges(d.block_changes),
    plannedSales: Array.isArray(d.planned_sales)
      ? d.planned_sales.map((p) => ({
          noticeDate: p.notice_date ?? null,
          approxSaleDate: p.approx_sale_date ?? null,
          seller: p.seller ?? null,
          relationships: Array.isArray(p.relationships) ? p.relationships : [],
          sharesToBeSold: p.shares_to_be_sold ?? null,
          marketValueUsd: p.market_value_usd ?? null,
          avgPricePerUnit: p.avg_price_per_unit ?? null,
          broker: p.broker ?? null,
          is10b51Plan: p.is_10b5_1_plan ?? null,
          edgarUrl: p.edgar_url ?? null,
          accessionNumber: p.accession_number ?? null,
          degraded: Boolean(p.degraded),
        }))
      : [],
    counts: {
      blocksReturned: counts.blocks_returned ?? 0,
      blocksAvailable: counts.blocks_available ?? 0,
      plannedSalesReturned: counts.planned_sales_returned ?? 0,
      plannedSalesAvailable: counts.planned_sales_available ?? 0,
      parseFailed: counts.parse_failed ?? 0,
      parseSkippedBudget: counts.parse_skipped_budget ?? 0,
    },
    disclaimer: d.disclaimer?.planned_sales ?? null,
  };
}

/**
 * Gouvernance (proxy annuel DEF 14A, back PR #26).
 *
 * Deux nullités distinctes, à ne pas confondre :
 * - `unavailable` → 404 out_of_coverage, émetteur non-US ;
 * - `unavailableReason: "no_proxy_filed"` → 200 avec des BLOCS À NULL. Une
 *   holding neuve ou une IPO récente n'a pas encore déposé de proxy. Ce n'est
 *   pas une panne, et `payRatio` / `payVsPerformance` valent littéralement
 *   `null` — pas des objets vides. Tester la nullité du bloc, jamais
 *   seulement la vacuité de ses tableaux.
 */
export function extractGovernance(response) {
  if (!response) return null;
  if (response.unavailable) {
    return { unavailable: true, detail: response.detail ?? null };
  }
  if (!response.data) return null;

  const d = response.data;
  const proxy = d.proxy ?? null;
  const payRatio = d.pay_ratio ?? null;
  const pvp = d.pay_vs_performance ?? null;

  return {
    proxy: proxy
      ? {
          form: proxy.form ?? null,
          filedDate: proxy.filed_date ?? null,
          accessionNumber: proxy.accession_number ?? null,
          entityName: proxy.entity_name ?? null,
          edgarUrl: proxy.edgar_url ?? null,
          // D203-18 : convocation extraordinaire déposée après l'annuelle lue.
          laterFiling: proxy.later_filing
            ? {
                filedDate: proxy.later_filing.filed_date ?? null,
                edgarUrl: proxy.later_filing.edgar_url ?? null,
              }
            : null,
        }
      : null,
    payRatio: payRatio
      ? {
          ratio: payRatio.ratio ?? null,
          ceoCompensation: payRatio.ceo_compensation ?? null,
          medianEmployeeCompensation:
            payRatio.median_employee_compensation ?? null,
          // Tri-état volontaire : true, false, ou null quand le back n'a pas
          // pu recouper. `?? null` et surtout pas `Boolean(...)`.
          consistent: payRatio.consistent ?? null,
          degradedReason: payRatio.degraded_reason ?? null,
          medianUnavailableReason: payRatio.median_unavailable_reason ?? null,
        }
      : null,
    payVsPerformance: pvp
      ? {
          // Un seul nom en titre serait faux dès qu'une année en déclare
          // plusieurs (PODD : McEvoy en titre, Petrovic seule en 2021).
          peoName: pvp.years?.some((y) => y.peo_unavailable_reason)
            ? null
            : pvp.peo_name ?? null,
          companySelectedMeasure: pvp.company_selected_measure ?? null,
          performanceMeasures: Array.isArray(pvp.performance_measures)
            ? pvp.performance_measures
            : [],
          years: Array.isArray(pvp.years)
            ? pvp.years.map((y) => ({
                fiscalYearEnd: y.fiscal_year_end ?? null,
                // D220-2 : la date fausse que la société a balisée, quand le back
                // l'a corrigée ; null partout ailleurs.
                fiscalYearEndTagged: y.fiscal_year_end_tagged ?? null,
                peoTotalComp: y.peo_total_comp ?? null,
                peoActuallyPaidComp: y.peo_actually_paid_comp ?? null,
                neoAvgTotalComp: y.neo_avg_total_comp ?? null,
                neoAvgActuallyPaidComp: y.neo_avg_actually_paid_comp ?? null,
                totalShareholderReturn: y.total_shareholder_return ?? null,
                peerGroupTsr: y.peer_group_tsr ?? null,
                netIncome: y.net_income ?? null,
                companySelectedMeasureValue:
                  y.company_selected_measure_value ?? null,
                peoUnavailableReason: y.peo_unavailable_reason ?? null,
                peos: y.peos ?? null,
                // D219-2 : total publié pour les dirigeants ensemble.
                peosCombined: y.peos_combined ?? null,
                // D217 : champs retirés, déclarés à une échelle fausse.
                scaleErrors: y.scale_errors ?? [],
              }))
            : [],
        }
      : null,
    executiveCompensation: {
      years: Array.isArray(d.executive_compensation?.years)
        ? d.executive_compensation.years
        : [],
      // D208-2 : l'intitulé publié quand l'émetteur ne dit pas actions ou options.
      equityAwardsTitles: d.executive_compensation?.equity_awards_titles ?? [],
      // D203-5 : lignes publiées mais refusées. null = back qui ne compte pas.
      rowsNotRead: d.executive_compensation?.rows_not_read ?? null,
      // D210-7 : lignes dont les montants ne font pas le total publié.
      rowsOffTotal: d.executive_compensation?.rows_off_total ?? null,
      rows: Array.isArray(d.executive_compensation?.rows)
        ? d.executive_compensation.rows.map((r) => ({
            name: r.name ?? null,
            title: r.title ?? null,
            year: r.year ?? null,
            salary: r.salary ?? null,
            bonus: r.bonus ?? null,
            stockAwards: r.stock_awards ?? null,
            optionAwards: r.option_awards ?? null,
            equityAwards: r.equity_awards ?? null,
            nonEquityIncentive: r.non_equity_incentive ?? null,
            pensionChange: r.pension_change ?? null,
            otherCompensation: r.other_compensation ?? null,
            total: r.total ?? null,
            // D208-4 : `[{title, amount}]`, publiés sous un intitulé qu'on ne range pas.
            unclassified: r.unclassified ?? null,
          }))
        : [],
    },
    directorCompensation: {
      equityAwardsTitles: d.director_compensation?.equity_awards_titles ?? [],
      rowsOffTotal: d.director_compensation?.rows_off_total ?? null,
      rows:Array.isArray(d.director_compensation?.rows)
        ? d.director_compensation.rows.map((r) => ({
            name: r.name ?? null,
            feesEarned: r.fees_earned ?? null,
            stockAwards: r.stock_awards ?? null,
            optionAwards: r.option_awards ?? null,
            equityAwards: r.equity_awards ?? null,
            nonEquityIncentive: r.non_equity_incentive ?? null,
            pensionChange: r.pension_change ?? null,
            otherCompensation: r.other_compensation ?? null,
            total: r.total ?? null,
            // D210-8 : comme chez les dirigeants, `[{title, amount}]` ou null.
            unclassified: r.unclassified ?? null,
          }))
        : [],
    },
    votingProposals: Array.isArray(d.voting_proposals)
      ? d.voting_proposals.map((p) => ({
          number: p.number ?? null,
          description: p.description ?? null,
          proposalType: p.proposal_type ?? null,
          boardRecommendation: p.board_recommendation ?? null,
        }))
      : [],
    coverage: {
      payRatio: Boolean(d.coverage?.pay_ratio),
      payVsPerformanceYears: d.coverage?.pay_vs_performance_years ?? 0,
      executiveCompensationRows: d.coverage?.executive_compensation_rows ?? 0,
      directorCompensationRows: d.coverage?.director_compensation_rows ?? 0,
      votingProposals: d.coverage?.voting_proposals ?? 0,
      proposalsWithRecommendation:
        d.coverage?.proposals_with_recommendation ?? 0,
    },
    counters: {
      parseFailed: d.counters?.parse_failed ?? 0,
      rowsWithoutAmounts: d.counters?.rows_without_amounts ?? 0,
      degradedFields: Array.isArray(d.counters?.degraded_fields)
        ? d.counters.degraded_fields
        : [],
    },
    // R42-2 : politique de trading, calendrier 402(x), pairs (back #525).
    circular: circularView(d),
    // R43-2 : résultats de vote du dernier 8-K 5.07 (back #530).
    meetingVotes: meetingVotesView(d),
    // R42-3 : courses aux procurations (back #528), servies à côté de `data`.
    contests: proxyContestsView(response),
    unavailableReason: d.unavailable_reason ?? null,
    disclaimer: d.disclaimer ?? null,
  };
}

// ---------------------------------------------------------------------------
// Short interest FINRA (back PR #28)
// ---------------------------------------------------------------------------

// Un point de série, normalisé. Les 16 champs du back sont conservés : le
// tooltip du graphique en a besoin point par point (un point peut être clampé
// ou porter une variation neutralisée sans que le dernier point le soit).
//
// `?? null` partout, JAMAIS `|| null` : `0` est une valeur légitime et mesurée.
// ABIT au 2025-12-31 porte `short_interest: 0` — position soldée, confirmée par
// un `change_percent` de -100 — et deux points portent `days_to_cover: 0.0`.
// Un `||` les écraserait en `null` et afficherait « — » là où il faut « 0 ».
function normalizeShortInterestPoint(p) {
  if (!p) return null;
  return {
    settlementDate: p.settlement_date ?? null,
    shortInterest: p.short_interest ?? null,
    previousShortInterest: p.previous_short_interest ?? null,
    changePercent: p.change_percent ?? null,
    changeShares: p.change_shares ?? null,
    changeUnavailableReason: p.change_unavailable_reason ?? null,
    averageDailyVolume: p.average_daily_volume ?? null,
    daysToCover: p.days_to_cover ?? null,
    daysToCoverFinra: p.days_to_cover_finra ?? null,
    daysToCoverIsClamped: Boolean(p.days_to_cover_is_clamped),
    marketClass: p.market_class ?? null,
    issueName: p.issue_name ?? null,
    splitInCycle: Boolean(p.split_in_cycle),
    previousCycleRevised: Boolean(p.previous_cycle_revised),
    seriesBreak: Boolean(p.series_break),
    seriesBreakReasons: Array.isArray(p.series_break_reasons)
      ? p.series_break_reasons
      : [],
  };
}

// Axe du graphique : TOUS les cycles attendus, pas seulement ceux déclarés.
//
// Le back garantit `series.length + coverage.gaps.length === expected_points`
// (vérifié en phase 0 sur AAPL, AMC, GORO, ABIT, EOG). On fusionne donc les
// deux et on trie : chaque catégorie de l'axe devient un cycle FINRA réel.
//
// Pourquoi c'est nécessaire et pas cosmétique : ne passer que les points
// déclarés produirait un espacement RÉGULIER là où il manque des cycles.
// ABIT afficherait 39 pas égaux pour 46 cycles réels — un mensonge
// d'espacement, en plus d'une droite tirée par-dessus les trous. Les dates
// manquantes entrent avec `shortInterest: null`, ce que recharts refuse de
// relier (`connectNulls` est `false` par défaut) : la courbe se brise d'elle-même.
function buildShortInterestAxis(points, gaps) {
  const holes = (gaps ?? []).map((date) => ({
    settlementDate: date,
    shortInterest: null,
    isGap: true,
  }));
  const axis = [...points.map((p) => ({ ...p, isGap: false })), ...holes].sort((a, b) =>
    a.settlementDate < b.settlementDate ? -1 : a.settlementDate > b.settlementDate ? 1 : 0
  );

  // Un point encadré de DEUX trous n'a aucun segment à tracer : sans point
  // dessiné, il disparaît purement et simplement du graphique. Mesuré sur
  // ABIT, deux cycles sont dans ce cas — dont le 2026-05-15 à 208 K, qui est
  // le MAXIMUM de la série. L'axe montait bien à 220 K pendant que la courbe
  // plafonnait visuellement à 130 K.
  //
  // On les marque ici pour que le graphique leur dessine un point. Les autres
  // n'en portent pas : sur une série dense (47 cycles sur AAPL), un point par
  // cycle noierait la ligne.
  return axis.map((point, i) => ({
    ...point,
    isIsolated:
      !point.isGap &&
      (i === 0 || axis[i - 1].isGap) &&
      (i === axis.length - 1 || axis[i + 1].isGap),
  }));
}

export function extractShortInterest(response) {
  if (!response) return null;
  // Hors couverture : le back explique lui-même pourquoi (non-US, ou classe
  // d'actions non résolue). Le marqueur doit survivre au normalizer pour que
  // le composant relaie `detail` plutôt qu'une raison générique.
  if (response.unavailable) {
    return { unavailable: true, detail: response.detail ?? null };
  }
  if (!response.data) return null;

  const d = response.data;
  const coverage = d.coverage ?? {};
  const series = Array.isArray(d.series)
    ? d.series.map(normalizeShortInterestPoint).filter(Boolean)
    : [];

  // Un émetteur peut changer de nom entre deux cycles. Le point de rupture
  // porte le nouveau nom ; l'ancien vit sur le point PRÉCÉDENT. On apparie les
  // deux ici — c'est cette paire qui dit à l'utilisateur pourquoi la série
  // avant et après n'est pas comparable.
  const byDate = new Map(series.map((p, i) => [p.settlementDate, i]));
  const seriesBreaks = Array.isArray(coverage.series_breaks)
    ? coverage.series_breaks.map((b) => {
        const index = byDate.get(b.settlement_date);
        const previous =
          index !== undefined && index > 0 ? series[index - 1] : null;
        return {
          settlementDate: b.settlement_date ?? null,
          reasons: Array.isArray(b.reasons) ? b.reasons : [],
          issueName: b.issue_name ?? null,
          previousIssueName: previous?.issueName ?? null,
        };
      })
    : [];

  return {
    source: response.source ?? null,
    latest: d.latest
      ? {
          ...normalizeShortInterestPoint(d.latest),
          publishedDate: d.latest.published_date ?? null,
          dataAgeDays: d.latest.data_age_days ?? null,
        }
      : null,
    series,
    axis: buildShortInterestAxis(series, coverage.gaps),
    coverage: {
      points: coverage.points ?? 0,
      expectedPoints: coverage.expected_points ?? 0,
      range: Array.isArray(coverage.range) ? coverage.range : null,
      finraSymbol: coverage.finra_symbol ?? null,
      gaps: Array.isArray(coverage.gaps) ? coverage.gaps : [],
      seriesBreaks,
    },
  };
}

// Volatilité GARCH(1,1) du titre, servie dans SA devise de cotation (back
// PR #31). Le marqueur `unavailable` doit survivre au normalizer : un 404
// `out_of_coverage` signifie « moins de 1 000 séances », pas « panne », et la
// carte le rend en « — » plutôt qu'en erreur.
export function extractVolatility(response) {
  if (!response) return null;
  if (response.unavailable) {
    return { unavailable: true, detail: response.detail ?? null };
  }
  const d = response.data;
  if (!d) return null;

  const garch = d.garch ?? null;
  const coverage = d.coverage ?? {};

  return {
    symbol: d.symbol ?? null,
    asOf: d.as_of ?? null,
    computedAt: d.computed_at ?? null,
    currency: d.currency ?? null,
    exchangeTimezone: d.exchange_timezone ?? null,
    fxConverted: d.params?.fx_converted ?? null,
    minSessions: d.params?.min_sessions ?? null,
    horizon: d.params?.horizon ?? null,
    sessionLines: sessionCloseLines(d.session_check, 'Volatilité calculée'),
    coverage: {
      sessions: coverage.sessions ?? null,
      returnsUsed: coverage.returns_used ?? null,
      firstSession: coverage.first_session ?? null,
      lastSession: coverage.last_session ?? null,
    },
    garch: garch
      ? {
          annualizedPct: garch.volatility?.annualized_pct ?? null,
          dailyPct: garch.volatility?.daily_pct ?? null,
          omega: garch.omega ?? null,
          alpha: garch.alpha ?? null,
          beta: garch.beta ?? null,
          persistence: garch.persistence ?? null,
          varianceH1: garch.variance_h1 ?? null,
          lastShockSquared: garch.last_shock_squared ?? null,
          lastVariance: garch.last_variance ?? null,
          unconditionalAnnualizedPct: garch.unconditional_annualized_pct ?? null,
          convergenceFlag: garch.convergence_flag ?? null,
          sessionsUsed: garch.sessions_used ?? null,
          degradedReason: garch.degraded_reason ?? null,
        }
      : null,
  };
}
