import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import DebtMaturitiesCard from '../src/components/fundamentals/DebtMaturitiesCard';
import FX from '../scripts/fixtures/debt_maturities_2026_12_12.json';

const block = (s) => FX[s].body.data.debt_maturities;
const debt = (s) => Object.fromEntries(FX[s].body.data.concepts.long_term_debt.series.map((p) => [p.year, p]));
const text = () => document.body.textContent.replace(/\s/g, ' ');

describe('DebtMaturitiesCard (F116)', () => {
  afterEach(cleanup);

  it('montre les six tranches de KEX, datées depuis la clôture', () => {
    render(<DebtMaturitiesCard block={block('KEX')} />);
    expect(screen.getAllByRole('row')).toHaveLength(7);
    expect(text()).toContain('clos le 31/12/2025');
    expect(text()).not.toContain('de retard');
  });

  it('dit le retard de TTAN et garde « — » sur les tranches non publiées', () => {
    render(<DebtMaturitiesCard block={block('TTAN')} debtByYear={debt('TTAN')} />);
    expect(text()).toContain('1 exercice de retard');
    expect(text()).toContain('clos le 31/01/2026, la dette à long terme publiée est de');
    expect(screen.getByRole('row', { name: /4e année/ }).textContent).toContain('—');
  });

  it('sans échéancier, une phrase et aucun tableau', () => {
    render(<DebtMaturitiesCard block={block('TMDX')} />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(text()).toContain('ne veut pas dire');
  });
});
