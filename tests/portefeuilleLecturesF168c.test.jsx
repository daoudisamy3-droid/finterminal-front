// F168-3 — quatre lectures trompeuses (audit d'affichage du 25/12, constats
// Z3-8, Z3-5, Z3-6, Z1-15). Corps des VRAIES routes `/portfolio/tax-sheet`,
// `/fund/book` et `/portfolio/transactions` ; quand le cas n'existe dans aucun
// corps réel, il est construit à partir d'un corps réel, en changeant le seul
// champ en cause, et le test le dit.
import { describe, it, expect } from 'vitest';
import TAX from '../scripts/fixtures/fiche_fiscale_2026_12_01.json';
import FUND from '../scripts/fixtures/fund_book_scorecard_2026_11_16.json';
import TX from '../scripts/fixtures/transactions_2026_09_07.json';
import { taxSheetView } from '../src/utils/taxSheet';
import { bookView, eur } from '../src/utils/fundBook';
import { feesFooter, totalFeesEur, grossBuysEur } from '../src/utils/fees';
import { formatPercent } from '../src/utils/format';

const TAX_BODY = TAX.lines.body;

function withRatio(ratio, proves) {
  const levy = TAX_BODY.french_levy;
  return {
    ...TAX_BODY,
    french_levy: {
      ...levy,
      judged: [{ ...levy.judged[0], received_over_gross: ratio, proves_no_french_levy: proves }],
    },
  };
}

describe('Z3-8 : le rapport « reçu / brut » ne s’écrit jamais comme le seuil quand le verdict diffère', () => {
  it('le corps réel : seuil 0,814, rapports loin du seuil, rendus au dixième', () => {
    const view = taxSheetView(TAX_BODY);
    expect(view.threshold).toBe('81,4 %');
    expect(view.judged.map((j) => j.ratio)).toEqual(['96,5 %', '71,9 %', '294,1 %']);
  });

  it('0,8143 (au-dessus, prouve) ne s’écrit pas « 81,4 % » comme le seuil', () => {
    const view = taxSheetView(withRatio(0.8143, true));
    expect(view.judged[0].ratio).toBe('81,43 %');
    expect(view.judged[0].proof).toBe('aucun prélèvement français');
  });

  it('0,8137 (en dessous, ne prouve rien) ne s’écrit pas « 81,4 % » non plus', () => {
    const view = taxSheetView(withRatio(0.8137, false));
    expect(view.judged[0].ratio).toBe('81,37 %');
    expect(view.judged[0].proof).toBe('ne prouve rien');
  });

  it('égal au seuil : « 81,4 % », et le back dit « ne prouve rien » (strictement au-dessus)', () => {
    expect(taxSheetView(withRatio(0.814, false)).judged[0].ratio).toBe('81,4 %');
  });
});

describe('Z3-5 : une ligne en attente du fonds fictif n’a pas de coût', () => {
  const view = bookView(FUND.book, {});
  const pending = view.lines.filter((l) => l.statusKey === 'PENDING_ENTRY');

  it('le corps réel porte deux lignes en attente, servies avec cost_eur 1000 (le montant proposé)', () => {
    expect(pending.map((l) => l.symbol)).toEqual(['EXC.T', 'EXD']);
    expect(FUND.book.data.lines[2].cost_eur).toBe(1000);
  });

  it('la colonne Coût dit « — » et le montant proposé est nommé comme tel', () => {
    for (const line of pending) {
      expect(line.cost).toBe('—');
      expect(line.proposedAmount).toBe(`montant proposé : ${eur(1000)}`);
    }
  });

  it('une ligne ouverte garde son coût, sans mention de montant proposé', () => {
    const open = view.lines.find((l) => l.statusKey === 'OPEN');
    expect(open.cost).not.toBe('—');
    expect(open.proposedAmount).toBeNull();
  });
});

describe('Z3-6 : le total des frais ne compte jamais des dollars comme des euros', () => {
  it('sur les 26 transactions réelles, rien n’est écarté et le total reste celui du back', () => {
    const footer = feesFooter(TX);
    expect(footer.excluded).toBe(0);
    expect(footer.total).toBe(11.989266922825076);
    expect(footer.gross).toBe(327.93805243152605);
    expect(footer.incompleteSentence).toBeNull();
  });

  it('un taux absent sur une ligne en dollars l’écarte du total, qui se dit incomplet', () => {
    const usdBuy = TX.find((t) => t.transaction_type === 'BUY' && t.currency === 'USD' && t.fees > 0);
    const rows = TX.map((t) => (t === usdBuy ? { ...t, fx_rate_to_eur: null } : t));
    const footer = feesFooter(rows);
    const reference = feesFooter(TX);
    expect(footer.excluded).toBe(1);
    // L'ancien `?? 1` comptait la ligne en dollars pour des euros.
    expect(footer.total).toBeCloseTo(reference.total - usdBuy.fees * usdBuy.fx_rate_to_eur, 12);
    expect(footer.incompleteSentence).toBe(
      '1 opération écartée de ce total : un frais, un montant ou un taux de change y manque.'
    );
  });

  it('un frais inconnu n’entre pas pour zéro : la ligne est écartée et comptée', () => {
    const rows = TX.map((t, i) => (i === 0 ? { ...t, fees: null } : t));
    expect(feesFooter(rows).excluded).toBe(1);
  });

  it('une ligne en euros sans taux reste comptée : un euro vaut un euro', () => {
    const eurRow = TX.find((t) => t.currency === 'EUR' && t.fees > 0);
    const rows = TX.map((t) => (t === eurRow ? { ...t, fx_rate_to_eur: null } : t));
    expect(feesFooter(rows).excluded).toBe(0);
    expect(totalFeesEur(rows)).toBe(totalFeesEur(TX));
    expect(grossBuysEur(rows)).toBe(grossBuysEur(TX));
  });
});

describe('Z1-15 : formatPercent ne signe pas un zéro arrondi et n’écrit pas « ∞ »', () => {
  it('une variation minuscule s’écrit « 0,00 % », sans « + » ni « - »', () => {
    expect(formatPercent(0.0000046)).toBe('0,00 %');
    expect(formatPercent(-0.0000046)).toBe('0,00 %');
    expect(formatPercent(0.004, { alreadyPercent: true })).toBe('0,00 %');
  });

  it('une variation qui survit à l’arrondi garde son signe', () => {
    expect(formatPercent(0.0001)).toBe('+0,01 %');
    expect(formatPercent(-0.0001)).toBe('-0,01 %');
    expect(formatPercent(0.25)).toBe('+25,00 %');
  });

  it('un infini n’est pas un pourcentage : « — »', () => {
    expect(formatPercent(Infinity)).toBe('—');
    expect(formatPercent(-Infinity, { alreadyPercent: true })).toBe('—');
  });

  it('withSign: false et un zéro exact ne changent pas', () => {
    expect(formatPercent(0.25, { withSign: false })).toBe('25,00 %');
    expect(formatPercent(0)).toBe('0,00 %');
  });
});
