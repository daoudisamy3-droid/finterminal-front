// F168-1 — trois lectures trompeuses du portefeuille (audit d'affichage du
// 25/12, constats Z3-1, Z3-2, Z3-3). Corps des VRAIES routes `/summary` et
// `/performance`, portefeuilles d'exemple ; rien n'est écrit à la main.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SUMMARY from '../scripts/fixtures/summary_toutes_lignes_2026_12_07.json';
import UNVALUED from '../scripts/fixtures/ligne_non_valorisee_2026_12_07.json';
import PERF from '../scripts/fixtures/performance_session_2026_12_05.json';
import PROD from '../scripts/fixtures/summary_v11_2026_09_14.json';
import { dividendCell, totalPnlMissingReason } from '../src/utils/dividendStatus';
import { portfolioPerformanceView } from '../src/utils/portfolioPerformance';
import PositionCard from '../src/components/dashboard/PositionCard';

const state = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/usePortfolioPerformance', () => ({
  usePortfolioPerformance: () => state.value,
}));

import PerformanceCard from '../src/components/portfolio/PerformanceCard';

// Le portefeuille RÉEL servi par la production le 14/09 (forme v11) : TMDX
// n'a rien détaché (`none_detached`, 0.0, total servi), RIO a un dividende saisi.
const prod = (ticker) => PROD.open_positions.find((p) => p.ticker === ticker);
// Gels d'exemple de la vraie route : AIXA.DE détaché et non saisi (total
// `null`), NVDA non valorisée et calendrier non lu.
const line = (ticker) => SUMMARY.sold.body.open_positions.find((p) => p.ticker === ticker);
const unvaluedNvda = UNVALUED.split_plan.summary.body.open_positions.find((p) => p.ticker === 'NVDA');

describe('Z3-2 : un zéro mesuré n’est pas une donnée inconnue', () => {
  it('les corps figés portent bien les cas qu’on croit', () => {
    expect(prod('TMDX').dividends_status).toBe('none_detached');
    expect(prod('TMDX').dividends_native).toBe(0);
    expect(prod('RIO').dividends_status).toBe('recorded');
    expect(line('AIXA.DE').dividends_status).toBe('unrecorded_detachment');
    expect(line('AIXA.DE').dividends_native).toBeNull();
    expect(unvaluedNvda.dividends_status).toBe('unknown');
  });

  it('TMDX, aucun détachement : un montant à zéro et sa raison, plus « — »', () => {
    const cell = dividendCell(prod('TMDX'));
    expect(cell.text).toBe('$ 0,00');
    expect(cell.sub).toBe('aucun dividende détaché depuis l’achat');
  });

  it('AIXA.DE, détaché et non saisi : « — » et la raison', () => {
    expect(dividendCell(line('AIXA.DE'))).toEqual({ text: '—', sub: 'dividende détaché, non saisi' });
  });

  it('calendrier non lu : « — » et la raison', () => {
    expect(dividendCell(unvaluedNvda)).toEqual({ text: '—', sub: 'calendrier des dividendes non lu' });
  });

  it('RIO, dividende saisi : son montant et son rendement sur prix de revient, inchangés', () => {
    expect(dividendCell(prod('RIO'))).toEqual({ text: '$ 0,66', sub: '1,29 % du prix de revient' });
  });

  it('un statut inconnu de l’écran ne produit aucune phrase, ni code machine', () => {
    expect(dividendCell({ ...line('AIXA.DE'), dividends_status: 'nouveau_statut' })).toEqual({ text: '—', sub: null });
  });

  it('un zéro sans statut (back antérieur à la v7) reste « — » sans phrase', () => {
    const old = { ...prod('TMDX') };
    delete old.dividends_status;
    expect(dividendCell(old)).toEqual({ text: '—', sub: null });
  });

  it('le P&L total « — » d’une ligne valorisée dit que son dividende manque', () => {
    expect(line('AIXA.DE').total_pnl_eur).toBeNull();
    expect(totalPnlMissingReason(line('AIXA.DE'))).toBe('total incomplet : dividende détaché, non saisi');
    expect(totalPnlMissingReason(prod('TMDX'))).toBeNull();
  });

  it('une ligne non valorisée garde sa propre raison, pas celle du dividende', () => {
    expect(unvaluedNvda.total_pnl_eur).toBeNull();
    expect(totalPnlMissingReason(unvaluedNvda)).toBeNull();
  });
});

describe('Z3-1 : la carte d’une position nomme ses deux chiffres', () => {
  it('le pourcentage est celui du titre en devise, le montant le total en euros', () => {
    render(
      <MemoryRouter>
        <PositionCard position={prod('TMDX')} />
      </MemoryRouter>,
    );
    expect(screen.getByText('titre, en devise, hors change et dividendes')).toBeTruthy();
    expect(screen.getByText('total en €, change et dividendes compris')).toBeTruthy();
  });

  it('un total absent dit pourquoi au lieu du libellé', () => {
    render(
      <MemoryRouter>
        <PositionCard position={line('AIXA.DE')} />
      </MemoryRouter>,
    );
    expect(screen.getByText('total incomplet : dividende détaché, non saisi')).toBeTruthy();
    expect(screen.queryByText('total en €, change et dividendes compris')).toBeNull();
  });
});

describe('Z3-3 : un XIRR absent dit pourquoi', () => {
  // Le corps `complete` de la vraie route, avec le bloc `money_weighted` que
  // la MÊME route a servi sur le portefeuille vide (`no_cash_flow`) : aucune
  // valeur écrite à la main, deux réponses servies assemblées.
  const payload = {
    ...PERF.complete.body,
    money_weighted: PERF.vide.body.money_weighted,
  };

  it('le corps assemblé porte bien un XIRR refusé', () => {
    expect(PERF.vide.body.money_weighted.xirr_unavailable_reason).toBe('no_cash_flow');
    expect(PERF.complete.body.unavailable_reason ?? null).toBeNull();
  });

  it('la tuile rend la raison traduite, plus « — jours »', () => {
    state.value = { isLoading: false, isError: false, data: portfolioPerformanceView(payload) };
    render(
      <MemoryRouter>
        <PerformanceCard />
      </MemoryRouter>,
    );
    expect(screen.getByText('Aucun flux : il n’y a rien à actualiser.')).toBeTruthy();
    expect(screen.queryByText(/— jours/)).toBeNull();
  });
});
