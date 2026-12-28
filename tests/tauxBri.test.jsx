import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import BisPolicyRatesSection from '../src/components/macro/BisPolicyRatesSection';
import BisCreditSection from '../src/components/macro/BisCreditSection';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels';
import { NAV } from '../src/navigation/manifest.js';
import { policyHistoryView } from '../src/utils/macroBis';
// Réponses de la VRAIE route du back (#1450) sur les extraits réels des
// fichiers BRI de sa PR — `scripts/fixtures/gen_macro_bis_2026_12_28.py`.
import FX from '../scripts/fixtures/macro_bis_2026_12_28.json';

// recharts mesure son cadre : jsdom n'a pas l'observateur.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const ok = (data) => ({ data, isLoading: false, isError: false });
let answers = {};
const asked = [];
vi.mock('../src/hooks/useMacroBis', () => ({
  useBisPolicyRates: (area, options) => {
    asked.push(['policy', area, options.enabled]);
    return answers[`policy:${area}`] ?? ok(area ? FX[`policy_${area}`] : FX.policy_latest);
  },
  useBisCredit: (area, options) => {
    asked.push(['credit', area, options.enabled]);
    return answers[`credit:${area}`] ?? ok(area ? FX[`credit_${area}`] : FX.credit_latest);
  },
}));

beforeEach(() => {
  answers = {};
  asked.length = 0;
});

const text = (c) => c.textContent;

describe('taux directeurs BRI à l’écran', () => {
  it('une ligne par zone : taux, écart en points, dernier changement, source', () => {
    const { container } = render(<BisPolicyRatesSection id="taux-directeurs" title="Taux directeurs (BRI)" visible />);
    const row = screen.getByRole('button', { name: 'Historique — United States' }).closest('tr');
    expect(within(row).getByText('4,125 %')).toBeTruthy();
    expect(within(row).getByText('+0,25 pt')).toBeTruthy();
    expect(within(row).getByText('10/12/2026')).toBeTruthy();
    expect(text(container)).toContain('Source : BRI');
    expect(text(container)).toContain('fichier BRI du 22/12/2026');
    expect(asked[0]).toEqual(['policy', null, true]);
  });

  it('États-Unis et zone euro : la référence servie (FRED, BCE) est à l’écran', () => {
    const { container } = render(<BisPolicyRatesSection id="taux-directeurs" title="t" visible />);
    expect(text(container)).toContain(FX.policy_latest.data.areas.find((a) => a.area === 'US').reference_elsewhere);
    expect(text(container)).toContain(FX.policy_latest.data.areas.find((a) => a.area === 'XM').reference_elsewhere);
    expect(screen.getAllByText(/Référence ailleurs/)).toHaveLength(2);
  });

  it('un seul taux servi : pas d’écart inventé, un tiret', () => {
    render(<BisPolicyRatesSection id="taux-directeurs" title="t" visible />);
    const row = screen.getByRole('button', { name: 'Historique — Argentina' }).closest('tr');
    expect(within(row).getByText('—')).toBeTruthy();
    expect(within(row).getByText('10/07/2025')).toBeTruthy();
  });

  it('au clic, l’historique de la zone, sa période et ses statistiques', () => {
    const { container } = render(<BisPolicyRatesSection id="taux-directeurs" title="t" visible />);
    fireEvent.click(screen.getByRole('button', { name: 'Historique — United States' }));
    expect(asked.at(-1)).toEqual(['policy', 'US', true]);
    fireEvent.click(screen.getByRole('button', { name: '1 an' }));
    expect(text(container)).toContain('3 changements sur la période, 6 depuis le 01/06/1986');
    expect(text(container)).toContain('mid-point of the Federal Reserve target rate');
  });

  it('la période garde le taux en vigueur à son début et s’arrête au dernier point', () => {
    const v = policyHistoryView(FX.policy_US, '1a');
    expect(v.points[0]).toMatchObject({ date: '2025-12-21', value: 4.375, carried: true });
    expect(v.points.at(-1)).toMatchObject({ date: '2026-12-21', value: 4.125 });
    expect([v.minText, v.maxText, v.windowChangeText]).toEqual(['3,625 %', '4,375 %', '-0,25 pt']);
  });

  it('absences nommées : premier chargement non fait, base injoignable, zone inconnue', () => {
    answers['policy:null'] = ok(FX.no_rows);
    const { container, unmount } = render(<BisPolicyRatesSection id="taux-directeurs" title="t" visible />);
    expect(text(container)).toContain('Pas encore de donnée : le premier chargement du jeu BRI n’a pas tourné.');
    expect(text(container)).not.toMatch(/0,00 %/);
    unmount();
    answers['policy:null'] = ok(FX.policy_latest);
    answers['policy:US'] = ok(FX.policy_ZZ);
    const second = render(<BisPolicyRatesSection id="taux-directeurs" title="t" visible />);
    fireEvent.click(screen.getByRole('button', { name: 'Historique — United States' }));
    expect(text(second.container)).toContain('Cette zone n’est pas dans le jeu BRI.');
  });

  it('hors écran : aucune requête', () => {
    render(<BisPolicyRatesSection id="taux-directeurs" title="t" visible={false} />);
    expect(asked.at(-1)).toEqual(['policy', null, false]);
  });
});

describe('crédit privé et écart crédit/PIB BRI à l’écran', () => {
  it('le dernier trimestre par zone, en % du PIB et en points', () => {
    render(<BisCreditSection id="credit-pib" title="t" visible />);
    const fr = screen.getByRole('button', { name: 'Détail du crédit — France' }).closest('tr');
    for (const t of ['217,7 % du PIB', '99,5 % du PIB', '-12,66 pts de PIB', 'T2 2026']) {
      expect(within(fr).getByText(t)).toBeTruthy();
    }
  });

  it('une mesure non publiée est nommée, jamais mise à zéro', () => {
    render(<BisCreditSection id="credit-pib" title="t" visible />);
    const xm = screen.getByRole('button', { name: 'Détail du crédit — Euro area' }).closest('tr');
    const dashes = within(xm).getAllByText('—');
    expect(dashes).toHaveLength(2);
    expect(dashes[0].getAttribute('title')).toBe('Non publié par la BRI pour cette zone');
    const agg = screen.getByRole('button', { name: 'Détail du crédit — Advanced economies' }).closest('tr');
    expect(within(agg).getByText('agrégat')).toBeTruthy();
  });

  it('au clic, une tuile par mesure : valeur, variations en points, trimestre, source', () => {
    const { container } = render(<BisCreditSection id="credit-pib" title="t" visible />);
    fireEvent.click(screen.getByRole('button', { name: 'Détail du crédit — Euro area' }));
    expect(asked.at(-1)).toEqual(['credit', 'XM', true]);
    expect(text(container)).toContain('Écart crédit/PIB');
    expect(text(container)).toContain('-15,70 pts de PIB');
    expect(text(container)).toContain('T2 2026 · Source : BRI');
    expect(text(container)).toContain('Non publié par la BRI pour cette zone : Crédit privé, tous prêteurs, Crédit privé, banques.');
  });

  it('base injoignable et requête en échec', () => {
    answers['credit:null'] = ok(FX.store_unreachable);
    const a = render(<BisCreditSection id="credit-pib" title="t" visible />);
    expect(text(a.container)).toContain('La base de FinTerminal est injoignable');
    a.unmount();
    answers['credit:null'] = { data: undefined, isLoading: false, isError: true };
    const b = render(<BisCreditSection id="credit-pib" title="t" visible />);
    expect(text(b.container)).toContain('La requête n’a pas abouti');
  });
});

describe('place dans Macro › Taux', () => {
  it('deux sections après le crédit américain, sans groupe étendu, routes déclarées', () => {
    const ids = MACRO_SECTIONS.map((s) => s.id);
    expect(ids.slice(ids.indexOf('credit'), ids.indexOf('credit') + 3)).toEqual(['credit', 'taux-directeurs', 'credit-pib']);
    const taux = NAV.find((t) => t.key === 'macro').subs.find((s) => s.key === 'taux');
    expect(taux.backRoutes).toEqual(
      expect.arrayContaining(['GET /api/v1/macro/bis/policy-rates', 'GET /api/v1/macro/bis/credit'])
    );
  });
});
