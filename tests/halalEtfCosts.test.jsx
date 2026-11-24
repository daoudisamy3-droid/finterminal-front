// R52-2 : le bloc « Frais et rendements publiés des fonds halal US » rendu sur
// la fixture de la VRAIE route (`scripts/fixtures/halal_etf_costs_2026_11_24.json`).
// Le smoke tourne sans back et ne voit que l'état d'erreur ; ici on lit ce que
// l'écran écrit.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, within } from '@testing-library/react';

const query = { data: undefined, isPending: false, isError: false };
vi.mock('../src/hooks/useHalalEtfCosts', () => ({ useHalalEtfCosts: () => query }));

import HalalEtfCostsCard from '../src/components/portfolio/HalalEtfCostsCard';
import {
  FAILED_REASON,
  INDEX_LABEL_REASONS,
  NO_RANKING_NOTE,
  PAST_RETURNS_NOTE,
  SPREAD_PERIODS_NOTE,
} from '../src/components/portfolio/halalEtfCostsLabels';

const dir = join(__dirname, '..', 'scripts', 'fixtures');
const FX = JSON.parse(readFileSync(join(dir, 'halal_etf_costs_2026_11_24.json'), 'utf8'));

function show(body, state = {}) {
  Object.assign(query, { data: body, isPending: false, isError: false, ...state });
  return render(<HalalEtfCostsCard />);
}

afterEach(cleanup);

describe('Frais et rendements publiés des fonds halal US, rendus sur la vraie route', () => {
  it('SPUS : 0,45 %, 50 $, +20,37 % sur un an, et ses deux indices sur la même ligne de périodes', () => {
    show(FX.served);
    const spus = screen.getByRole('row', { name: 'SPUS' });
    expect(within(spus).getByText('0,45 %')).toBeTruthy();
    expect(within(spus).getByText('$ 50')).toBeTruthy();
    expect(within(spus).getByText('+20,37 %')).toBeTruthy();
    expect(within(spus).getByText('depuis le 17/12/2019')).toBeTruthy();
    expect(within(spus).getByText('30/11/2025')).toBeTruthy();
    expect(screen.getByText(/S&P 500® Total Return Index/)).toBeTruthy();
    expect(screen.getByText('+15,00 %')).toBeTruthy();
  });

  it('onze classes dans l’ordre servi, Amana sans nom d’indice déposé', () => {
    show(FX.served);
    const rows = screen.getAllByRole('row').map((r) => r.getAttribute('aria-label')).filter(Boolean);
    expect(rows).toEqual(['SPUS', 'HLAL', 'UMMA', 'AMAGX', 'AMIGX', 'AMANX', 'AMINX', 'AMDWX', 'AMIDX', 'AMAPX', 'AMIPX']);
    const amana = screen.getAllByText((_, el) => el?.tagName === 'TD' && el.textContent === `Indice : ${INDEX_LABEL_REASONS.no_label_in_filing}`);
    expect(amana).toHaveLength(8);
    // L'indice obligataire d'Amana Participation, sous ses deux classes, signe servi.
    expect(screen.getAllByText('-1,58 %')).toHaveLength(2);
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === '11 classes de parts lues sur 11.')).toBeTruthy();
  });

  it('les trois notes : périodes différentes, rendements passés, aucun classement', () => {
    show(FX.served);
    expect(screen.getByText(SPREAD_PERIODS_NOTE)).toBeTruthy();
    expect(screen.getByText(PAST_RETURNS_NOTE)).toBeTruthy();
    expect(screen.getByText(NO_RANKING_NOTE)).toBeTruthy();
  });

  it('SEC muette (503) : une panne, aucun frais affiché', () => {
    // Une requête en échec quitte `isPending` (statut `error` chez TanStack v5).
    show(undefined, { isError: true, isPending: false });
    expect(screen.getByText(FAILED_REASON)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('chargement, ou carte pas encore visible (requête coupée) : aucune ligne, aucune phrase d’absence', () => {
    show(undefined, { isPending: true });
    expect(screen.queryByRole('row')).toBeNull();
    expect(screen.queryByText(/sans liste/)).toBeNull();
  });
});
