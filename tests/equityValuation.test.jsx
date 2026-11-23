// R36-2 : le bloc « Modèles de fonds propres » rendu sur la fixture de la VRAIE
// route (`scripts/fixtures/equity_valuation_2026_11_23.json`). Le smoke tourne
// sans back et ne voit que l'état d'erreur ; ici on lit ce que l'écran écrit
// sur des payloads servis.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import EquityValuationBlock from '../src/components/valuation/EquityValuationBlock';
import { equityValuationView } from '../src/utils/equityValuation';
import { EQUITY_REASONS, EQUITY_UNREACHABLE } from '../src/components/valuation/equityValuationLabels';

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'equity_valuation_2026_11_23.json'), 'utf8')
);
const asFetched = (b) =>
  b._http_status === 404 && b.error === 'out_of_coverage'
    ? { unavailable: true, detail: b.detail, symbol: b.symbol }
    : b;
const q = (key, extra = {}) => ({
  data: equityValuationView(asFetched(FIX[key])),
  isLoading: false,
  isError: false,
  ...extra,
});
const flat = (t) => t.replace(/[  ]/g, ' ');
const props = { d0Basis: 'ttm', onD0Basis: () => {}, stageOneYears: 5, onStageOneYears: () => {} };
const text = () => flat(document.body.textContent);

afterEach(cleanup);

describe('Modèles de fonds propres, rendus sur la vraie route', () => {
  it('EOG : g* d’abord, puis la grille à trois colonnes, puis les deux étapes', () => {
    render(<EquityValuationBlock query={q('EOG')} {...props} />);
    const t = text();
    expect(t).toContain('4,74 %');
    expect(t).toContain('−2,88 pt');
    expect(t).toContain('$ 62,27');
    expect(t).toContain('$ 74,08');
    expect(t).toContain('$ 91,01');
    expect(t).toContain('$ 174,11');
    expect(t).toContain('$ 247,22');
    expect(t.indexOf('Gordon inversé')).toBeLessThan(t.indexOf('trois croissances'));
    expect(t.indexOf('trois croissances')).toBeLessThan(t.indexOf('deux étapes'));
    expect(t.indexOf('deux étapes')).toBeLessThan(t.indexOf('Résultat résiduel'));
    expect(t).toContain('Aswath Damodaran');
  });

  it('ARDX : aucun versement dit, résultat résiduel négatif servi', () => {
    render(<EquityValuationBlock query={q('ARDX')} {...props} />);
    const t = text();
    expect(t).toContain(flat(EQUITY_REASONS.no_dividend_rows));
    expect(t).toContain('$ -2,12');
    expect(t).toContain('Valeur négative, servie telle quelle');
    expect(t).not.toContain('trois croissances');
  });

  it('RIO : le résultat résiduel refusé avec la raison du 20-F', () => {
    render(<EquityValuationBlock query={q('RIO')} {...props} />);
    expect(text()).toContain('Déposant privé étranger');
  });

  it('AIXA.DE : refus de couverture avec la phrase du serveur, pas une erreur', () => {
    render(<EquityValuationBlock query={q('AIXA.DE')} {...props} />);
    expect(text()).toContain('DDM et residual income');
    expect(text()).not.toContain(EQUITY_UNREACHABLE);
  });

  it('chargement puis erreur', () => {
    const { container } = render(<EquityValuationBlock query={{ isLoading: true }} {...props} />);
    expect(container.textContent).toBe('');
    cleanup();
    render(<EquityValuationBlock query={{ isLoading: false, isError: true }} {...props} />);
    expect(text()).toContain(EQUITY_UNREACHABLE);
  });

  it('les sélecteurs remontent la base de D₀ et la durée de l’étape 1', () => {
    const onD0Basis = vi.fn();
    const onStageOneYears = vi.fn();
    render(<EquityValuationBlock query={q('KO')} {...props} onD0Basis={onD0Basis} onStageOneYears={onStageOneYears} />);
    fireEvent.click(screen.getByRole('radio', { name: 'D₀ dernier versement × fréquence' }));
    fireEvent.click(screen.getByRole('radio', { name: '10 ans' }));
    expect(onD0Basis).toHaveBeenCalledWith('regular');
    expect(onStageOneYears).toHaveBeenCalledWith(10);
  });
});
