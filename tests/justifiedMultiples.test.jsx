// R38-2 : le bloc « Multiples justifiés » rendu sur la fixture de la VRAIE
// route (`scripts/fixtures/equity_valuation_2026_11_23.json`, celle de R36-2,
// forme v2). Le smoke tourne sans back et ne voit que l'état d'erreur ; ici on
// lit ce que l'écran écrit sur des payloads servis.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, cleanup } from '@testing-library/react';

import JustifiedMultiplesBlock from '../src/components/valuation/JustifiedMultiplesBlock';
import { equityValuationView } from '../src/utils/equityValuation';
import { EQUITY_REASONS } from '../src/components/valuation/equityValuationLabels';
import {
  GRID_INCOMPLETE,
  JUSTIFIED_NOT_SERVED,
  JUSTIFIED_UNREACHABLE,
  NEGATIVE_IMPLIED_NOTE,
  NEGATIVE_ROE_NOTE,
} from '../src/components/valuation/justifiedMultiplesLabels';

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'equity_valuation_2026_11_23.json'), 'utf8')
);
const asFetched = (b) =>
  b._http_status === 404 && b.error === 'out_of_coverage'
    ? { unavailable: true, detail: b.detail, symbol: b.symbol }
    : b;
const q = (body, extra = {}) => ({ data: equityValuationView(asFetched(body)), isLoading: false, isError: false, ...extra });
const flat = (t) => t.replace(/[  ]/g, ' ');
const text = () => flat(document.body.textContent);

afterEach(cleanup);

describe('Multiples justifiés, rendus sur la vraie route', () => {
  it('EOG : croissance implicite négative d’abord, puis P/B, P/E, croissance durable', () => {
    render(<JustifiedMultiplesBlock query={q(FIX.EOG)} />);
    const t = text();
    expect(t).toContain('-8,00 %');
    expect(t).toContain(flat(NEGATIVE_IMPLIED_NOTE));
    expect(t).toContain('2,72×');
    expect(t).toContain('4,52×');
    expect(t).toContain('6,81×');
    expect(t).toContain('7,89×');
    expect(t).toContain('3,31×');
    expect(t).toContain('4,83×');
    expect(t).toContain('27,0 %');
    expect(t.indexOf('Croissance que le multiple observé suppose')).toBeLessThan(t.indexOf('P/B justifié'));
    expect(t.indexOf('P/B justifié')).toBeLessThan(t.indexOf('P/E justifié en avant'));
    expect(t.indexOf('P/E justifié en avant')).toBeLessThan(t.indexOf('Croissance durable'));
  });

  it('ARDX : P/B du modèle négatif servi, P/E refusé avec sa raison', () => {
    render(<JustifiedMultiplesBlock query={q(FIX.ARDX)} />);
    const t = text();
    expect(t).toContain('-3,10×');
    expect(t).toContain(flat(NEGATIVE_ROE_NOTE));
    expect(t).toContain(flat(EQUITY_REASONS.no_dividend_rows));
  });

  it('une colonne nulle fait tomber la grille entière', () => {
    const b = JSON.parse(JSON.stringify(FIX.EOG));
    b.data.justified_multiples.price_to_book.grid['0.03'] = null;
    render(<JustifiedMultiplesBlock query={q(b)} />);
    expect(text()).toContain(flat(GRID_INCOMPLETE));
    expect(text()).not.toContain('4,52×');
  });

  it('RIO : bloc refusé avec la raison du 20-F', () => {
    render(<JustifiedMultiplesBlock query={q(FIX.RIO)} />);
    expect(text()).toContain('Déposant privé étranger');
  });

  it('AIXA.DE : refus de couverture, pas une erreur', () => {
    render(<JustifiedMultiplesBlock query={q(FIX['AIXA.DE'])} />);
    expect(text()).toContain('DDM et residual income');
    expect(text()).not.toContain(JUSTIFIED_UNREACHABLE);
  });

  it('serveur d’avant #348, chargement, erreur', () => {
    const b = JSON.parse(JSON.stringify(FIX.EOG));
    delete b.data.justified_multiples;
    render(<JustifiedMultiplesBlock query={q(b)} />);
    expect(text()).toContain(flat(JUSTIFIED_NOT_SERVED));
    cleanup();
    const { container } = render(<JustifiedMultiplesBlock query={{ isLoading: true }} />);
    expect(container.textContent).toBe('');
    cleanup();
    render(<JustifiedMultiplesBlock query={{ isLoading: false, isError: true }} />);
    expect(text()).toContain(JUSTIFIED_UNREACHABLE);
  });
});
