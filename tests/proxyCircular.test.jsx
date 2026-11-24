// R42-2 : le bloc « Ce que la circulaire balise encore » de l'onglet
// Gouvernance, rendu sur la fixture de la VRAIE route
// (`scripts/fixtures/governance_circulaire_2026_11_24.json`) passée par le
// vrai normaliseur `extractGovernance`. Le smoke tourne sans back et ne voit
// que l'état d'erreur ; ici on lit ce que l'écran écrit.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, within } from '@testing-library/react';
import ProxyCircularBlock from '../src/components/governance/ProxyCircularBlock';
import { extractGovernance } from '../src/utils/tickerData';
import { CLOSE_STATUS_TEXT, UNREADABLE } from '../src/components/governance/circularLabels';

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'governance_circulaire_2026_11_24.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));
const circ = (body) => extractGovernance(body).circular;

afterEach(cleanup);

describe('Circulaire de vote, rendu sur la vraie route', () => {
  it('TMDX : cinq lignes, le texte publié est un nom, la variation telle que balisée', () => {
    render(<ProxyCircularBlock circular={circ(FX.TMDX)} />);
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(6); // en-tête + 5
    expect(within(rows[1]).getByText('Anil Ranganath')).toBeTruthy();
    expect(within(rows[1]).getByText('24/02/2025')).toBeTruthy();
    expect(within(rows[1]).getByText('3,47')).toBeTruthy();
    // Corcoran : variation non balisée, un tiret, jamais 0.
    expect(within(rows[3]).getByText('—')).toBeTruthy();
    expect(screen.getByText('5 ligne(s)')).toBeTruthy();
    // Politique adoptée ; deux drapeaux sur trois non balisés.
    expect(screen.getAllByText('Oui, tel que balisé')).toHaveLength(1);
    expect(screen.getAllByText('Non balisé')).toHaveLength(2);
    expect(screen.getAllByText('Non, tel que balisé')).toHaveLength(1);
    expect(screen.getByText(/Nasdaq Healthcare Index/)).toBeTruthy();
  });

  it('JNJ : le texte publié est une DATE, recopiée sans en faire une date d’attribution', () => {
    const { container } = render(<ProxyCircularBlock circular={circ(FX.JNJ)} />);
    expect(screen.getAllByText('2/15/2025')).toHaveLength(5);
    expect(screen.getAllByText('28/12/2025')).toHaveLength(5);
    expect(screen.getAllByText('0,0057')).toHaveLength(5);
    expect(container.textContent).not.toMatch(/0,57\s*%/);
  });

  it('EOG : aucune attribution déclarée, pas de tableau', () => {
    render(<ProxyCircularBlock circular={circ(FX.EOG)} />);
    expect(screen.getByText(CLOSE_STATUS_TEXT.none_declared)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('circulaire illisible : une phrase, aucun « non »', () => {
    const b = clone(FX.EOG);
    Object.assign(b.data, { insider_trading_policy: null, award_timing: null, peer_group_composition: null });
    b.data.counters.degraded_fields = ['circular_facts'];
    const { container } = render(<ProxyCircularBlock circular={circ(b)} />);
    expect(screen.getByText(UNREADABLE)).toBeTruthy();
    expect(container.textContent).not.toMatch(/tel que balisé/);
  });

  it('corps d’avant #525 : rien n’est rendu', () => {
    const b = clone(FX.EOG);
    delete b.data.insider_trading_policy;
    delete b.data.award_timing;
    delete b.data.peer_group_composition;
    const { container } = render(<ProxyCircularBlock circular={circ(b)} />);
    expect(container.textContent).toBe('');
  });
});
