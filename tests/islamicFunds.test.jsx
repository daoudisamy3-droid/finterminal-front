// R14-2 : le bloc « Présence dans les fonds islamiques US » rendu sur la
// fixture de la VRAIE route (`scripts/fixtures/islamic_funds_2026_11_23.json`)
// et sur le corps de production de RIO. Le smoke tourne sans back et ne voit
// que l'état d'erreur ; ici on lit ce que l'écran écrit.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, within } from '@testing-library/react';

const query = { data: undefined, isLoading: false, isError: false };
vi.mock('../src/hooks/useTickerIslamicFunds', () => ({ useTickerIslamicFunds: () => query }));

import IslamicFundsCard from '../src/components/halal/IslamicFundsCard';
import { FAILED_REASON, ISIN_REASONS, ROW_REASONS } from '../src/components/halal/islamicFundsLabels';

const dir = join(__dirname, '..', 'scripts', 'fixtures');
const FX = JSON.parse(readFileSync(join(dir, 'islamic_funds_2026_11_23.json'), 'utf8'));
const PROD = JSON.parse(readFileSync(join(dir, 'islamic_funds_prod_2026_11_23.json'), 'utf8'));

function show(body, state = {}) {
  Object.assign(query, { data: body, isLoading: false, isError: false, ...state });
  return render(<IslamicFundsCard symbol="X" />);
}

afterEach(cleanup);

describe('Présence dans les fonds islamiques US, rendue sur la vraie route', () => {
  it('RIO (production) : Amana Developing World, 3,69 % de l’actif net, les autres « non détenu au rapport du »', () => {
    show(PROD.RIO);
    const row = screen.getByRole('listitem', { name: 'AMDWX / AMIDX' });
    expect(within(row).getByText('Détenu')).toBeTruthy();
    expect(within(row).getByText(/3,69 % de l’actif net/)).toBeTruthy();
    expect(within(row).getByText(/7 687 500/)).toBeTruthy();
    expect(screen.getAllByText(/^Non détenu au rapport du /)).toHaveLength(5);
    expect(screen.getByText(ROW_REASONS.no_equities)).toBeTruthy();
    expect(screen.getByText(/profil de la société/)).toBeTruthy();
  });

  it('EOG : 2 des 6 fonds, 0,20 % chez SPUS, jamais « 19,94 % »', () => {
    show(FX.EOG);
    const summary = screen.getByText(/fonds qui ont pu répondre/);
    expect(summary.textContent).toMatch(/Détenu par 2 des 6 fonds/);
    const spus = screen.getByRole('listitem', { name: 'SPUS' });
    expect(within(spus).getByText(/0,20 % de l’actif net/)).toBeTruthy();
    expect(screen.queryByText(/19,9/)).toBeNull();
  });

  it('VOXR : ISIN en conflit, la raison dite, aucune présence affirmée', () => {
    show(FX.VOXR);
    expect(screen.getByText(ISIN_REASONS.isin_conflict)).toBeTruthy();
    expect(screen.queryByText('Détenu')).toBeNull();
    expect(screen.queryByText(/^Non détenu/)).toBeNull();
    expect(screen.queryByText(/fonds qui ont pu répondre/)).toBeNull();
  });

  it('SEC muette (503) : une panne, jamais « non détenu »', () => {
    show(undefined, { isError: true });
    expect(screen.getByText(FAILED_REASON)).toBeTruthy();
    expect(screen.queryByText(/^Non détenu/)).toBeNull();
  });

  it('chargement : aucun fonds affiché', () => {
    show(undefined, { isLoading: true });
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});
