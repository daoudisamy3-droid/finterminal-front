// F134 : les achats que la porte de conformité a refusés (back R90, bloc
// `refusals` de `/fund/proposals`), sous le journal. Rendu sur la fixture de la
// VRAIE route (`scripts/fixtures/fund_refusals_2026_12_15.json`, motifs sortis de
// la vraie porte sur des symboles fictifs).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, within } from '@testing-library/react';
import FundPage from '../src/pages/FundPage';

let query;
vi.mock('../src/hooks/useFundBook', () => ({
  useFundProposals: () => query,
  useFundBook: () => ({ isLoading: true }),
  useFundScorecard: () => ({ isLoading: true }),
  useFundAttribution: () => ({ isLoading: true }),
  useFundCommittee: () => ({ isLoading: true }),
  useFundCommitteeScores: () => ({ isLoading: true }),
  useFundCommitteeRanking: () => ({ isLoading: true }),
}));

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'fund_refusals_2026_12_15.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));

function renderBody(body, state = {}) {
  query = { isLoading: false, isError: false, data: body, ...state };
  return render(<FundPage panel="propositions" />);
}
const section = () => screen.queryByRole('region', { name: 'Achats refusés' });
const lines = () => within(section()).getAllByRole('row').map((r) => r.textContent);

afterEach(cleanup);

describe('Fonds — achats refusés', () => {
  it('un refus par ligne, du plus récent au plus ancien, motif en français et preuve servie', () => {
    renderBody(FX.refus);
    const text = section().textContent;
    expect(text).toContain('4 refus, du plus récent au plus ancien.');
    // en-tête, puis deux rangées par refus (la ligne et sa preuve)
    expect(lines()).toHaveLength(9);
    expect(lines()[1]).toContain('14/12/2026 21:00');
    expect(lines()[1]).toContain('EXC.T');
    expect(lines()[7]).toContain('09/12/2026 14:00');
    expect(lines()[7]).toContain('Titre exclu');
    expect(lines()[8]).toContain('afsc : Exemple Armement SA (Exemple : motif publié par la liste, liste du 2025-07-31)');
    expect(lines()[5]).toContain('Aucun statut charia saisi');
    expect(lines()[3]).toContain('Statut charia douteux');
    expect(lines()[3]).toContain('Statut charia périmé');
    expect(lines()[3]).toContain('500,00 €');
  });

  it('« pas pu vérifier » ne se lit jamais « exclu »', () => {
    renderBody(FX.refus);
    expect(lines()[1]).toContain('Listes d’exclusion : pas pu vérifier');
    expect(lines()[1]).toContain('Statut charia : pas pu vérifier');
    expect(lines()[1]).not.toContain('Titre exclu');
  });

  it('la coupe se dit avec les deux comptes servis', () => {
    renderBody(FX.truncated);
    expect(section().textContent).toContain('2 refus affichés sur 4 : les plus anciens ne sont pas affichés.');
    expect(lines()).toHaveLength(5);
  });

  it('aucun refus : une phrase, aucun tableau', () => {
    renderBody(FX.aucun);
    expect(section().textContent).toContain('Aucun achat refusé');
    expect(within(section()).queryByRole('table')).toBeNull();
  });

  it('serveur d’avant R90 (production du 15/12) : rien, jamais « aucun refus »', () => {
    expect(FX.prod_sans_bloc.data.refusals).toBeUndefined();
    renderBody(FX.prod_sans_bloc);
    expect(section()).toBeNull();
  });

  it('bloc illisible : dit, sans tableau', () => {
    const body = clone(FX.refus);
    body.data.refusals = { rows: null };
    renderBody(body);
    expect(section().textContent).toContain('Réponse illisible');
    expect(within(section()).queryByRole('table')).toBeNull();
  });

  it('motif inconnu : son code, aucune phrase inventée', () => {
    const body = clone(FX.refus);
    body.data.refusals.rows[0].motifs = ['motif_nouveau'];
    renderBody(body);
    expect(lines()[1]).toContain('motif_nouveau');
  });

  it('chargement, erreur ou base muette : dits une fois par le journal, pas deux', () => {
    renderBody(undefined, { isLoading: true });
    expect(section()).toBeNull();
    cleanup();
    renderBody(undefined, { isError: true });
    expect(section()).toBeNull();
    cleanup();
    renderBody(FX.unreachable);
    expect(section()).toBeNull();
  });
});
