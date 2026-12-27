// F165 — les dividendes de la fiche (Événements › Calendrier, Synthèse,
// Valorisation). Tout se compare au JOUR, jamais à l'instant : `new Date('2026-12-27')`
// est minuit UTC, donc déjà « passé » à 01 h à Paris, et un détachement du jour
// disparaissait de la frise et de la carte (audit du 25/12, Z6-5).

const DAY_MS = 24 * 60 * 60 * 1000;

export function dayOf(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

// Le jour du lecteur, comme `nextEarningsRow` (F35).
export function todayOf(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

function utc(day) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysFrom(today, day) {
  return Math.round((utc(day) - utc(today)) / DAY_MS);
}

// Un an plus tôt, à 45 jours près : la moitié d'un trimestre. Mesuré sur les
// vraies routes du 27/12 : RIO apparie son solde au solde (2026-08-14 contre
// 2025-08-15) et son acompte à l'acompte, là où « le versement précédent »
// comparait 2,11 $ à 2,54 $ (−16,9 %) au lieu de 1,48 $ (+42,6 %) ; O (mensuel)
// trouve toujours un voisin à moins de 16 jours. Hors de la fenêtre, rien :
// un versement exceptionnel sans pendant reste sans comparaison.
export const YEAR_AGO_TOLERANCE_DAYS = 45;

// `dividends` : du plus récent au plus ancien (`extractDividendsList`).
export function yearAgoComparison(dividends, index) {
  const current = dividends?.[index];
  const day = dayOf(current?.date);
  if (!day || !(current.amount > 0)) return null;
  const [y, m, d] = day.split('-').map(Number);
  const target = Date.UTC(y - 1, m - 1, d);
  let best = null;
  let bestGap = Infinity;
  for (let i = index + 1; i < dividends.length; i++) {
    const other = dayOf(dividends[i].date);
    if (!other || other >= day) continue;
    const gap = Math.abs(utc(other) - target) / DAY_MS;
    if (gap <= YEAR_AGO_TOLERANCE_DAYS && gap < bestGap) {
      best = dividends[i];
      bestGap = gap;
    }
  }
  if (!best || !(best.amount > 0)) return null;
  return {
    previousDate: dayOf(best.date),
    previousAmount: best.amount,
    rate: (current.amount - best.amount) / best.amount,
  };
}

// Le PLUS PROCHE détachement à venir, le jour même compris (Z6-4 : la liste
// arrive du plus récent au plus ancien, et `find` rendait le plus lointain).
export function nextExDividend(dividends, today) {
  if (!dividends) return null;
  return (
    dividends
      .filter((d) => dayOf(d.date) && dayOf(d.date) >= today)
      .sort((a, b) => dayOf(a.date).localeCompare(dayOf(b.date)))[0] ?? null
  );
}

// Le dernier détaché : date de détachement passée ou du jour. Un dividende
// annoncé (date future, FMP) n'est jamais « le dernier ».
export function lastExDividend(dividends, today) {
  if (!dividends) return null;
  return (
    dividends
      .filter((d) => dayOf(d.date) && dayOf(d.date) <= today)
      .sort((a, b) => dayOf(b.date).localeCompare(dayOf(a.date)))[0] ?? null
  );
}

// « Versé » seulement quand la date de versement est passée (Z6-3) : entre le
// détachement et le paiement, le dividende est détaché mais pas encore versé.
// Yahoo ne sert aucune date de versement : on ne dit rien de plus que le
// détachement.
export function paymentStatus(dividend, today) {
  const pay = dayOf(dividend?.paymentDate);
  if (!pay) return { status: 'unknown', date: null };
  return { status: pay <= today ? 'paid' : 'pending', date: pay };
}

// La frise : un détachement ET un versement à venir se lisent chacun sur sa
// propre date. Un versement dont le détachement est passé restait hors de la
// frise (Z6-5) ; le jour même y entre.
export function dividendTimelineEvents(dividends, today, horizonDays) {
  if (!dividends) return [];
  const events = [];
  const inWindow = (day) => day && day >= today && daysFrom(today, day) <= horizonDays;
  dividends.forEach((d) => {
    const ex = dayOf(d.date);
    if (inWindow(ex)) events.push({ type: 'dividend', date: ex, amount: d.amount });
    const pay = dayOf(d.paymentDate);
    if (inWindow(pay)) events.push({ type: 'payment', date: pay, amount: d.amount });
  });
  return events;
}

export function inDaysText(days) {
  if (days === 0) return 'aujourd’hui';
  return `dans ${days} jour${days > 1 ? 's' : ''}`;
}

// Les codes de fréquence de FMP. Un code inconnu n'est pas écrit : une clé du
// back n'arrive jamais brute à l'écran.
export const DIVIDEND_FREQUENCIES = {
  Monthly: 'mensuel',
  Quarterly: 'trimestriel',
  'Semi-Annual': 'semestriel',
  Annual: 'annuel',
};

export function dividendFrequencyLabel(code) {
  return DIVIDEND_FREQUENCIES[code] ?? null;
}
