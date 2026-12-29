// F176 : Portefeuille › Synthèse, bloc « Cours vérifiés » — les clôtures de
// chaque ligne ouverte recoupées par une seconde source (back 20-2,
// `GET /portfolio/close-check`). Le hook est simulé sur les corps de la VRAIE
// route : la fixture d'exemple (second avis fabriqué, dit dans sa provenance)
// et le corps de production lu au MCP le 29/12.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import FX from '../scripts/fixtures/cours_verifies_2026_12_29.json';
import PROD from '../scripts/fixtures/cours_verifies_production_2026_12_29.json';
import { closeCheckView } from '../src/utils/closeCheck';

const { state } = vi.hoisted(() => ({ state: { query: null, enabled: [] } }));

vi.mock('../src/hooks/useCloseCheck', () => ({
  useCloseCheck: (enabled) => {
    state.enabled.push(enabled);
    return state.query;
  },
}));

import CloseCheckCard from '../src/components/portfolio/CloseCheckCard';

const okq = (data) => ({ data, isLoading: false, isError: false });
const text = () => screen.getByTestId('cours-verifies').textContent.replace(/\s+/g, ' ');
// Aucune clé du back ne doit atteindre l'écran.
const RAW_KEYS = /second_source|no_reference|no_open_position|twelvedata|yfinance|close_split|max_abs|ecart_bps/;

beforeEach(() => {
  state.query = okq(FX.lines.body);
  state.enabled = [];
});

describe('Cours vérifiés — la vue', () => {
  it('compte les lignes recoupées sur les lignes servies, sans rien recalculer', () => {
    const v = closeCheckView(PROD.body);
    expect(v.state).toBe('ready');
    expect(v.checkedCount).toBe(4);
    expect(v.lineCount).toBe(5);
    expect(v.flaggedCount).toBe(0);
    expect(v.asOf).toBe('28/12/2026');
  });

  it('un écart sous le centième de point de base ne s’écrit pas « 0,00 »', () => {
    const eog = closeCheckView(PROD.body).rows.find((r) => r.ticker === 'EOG');
    expect(eog.maxGap).toBe('moins de 0,01 pb');
    expect(eog.compared).toBe('60 sur 60');
  });

  it('une ligne non vérifiée n’a ni écart ni compte : « — », jamais zéro', () => {
    const aixa = closeCheckView(PROD.body).rows.find((r) => r.ticker === 'AIXA.DE');
    expect(aixa.checked).toBe(false);
    expect(aixa.maxGap).toBe('—');
    expect(aixa.compared).toBe('—');
    expect(aixa.flagged).toBe('—');
    expect(aixa.reason).toBe('la seconde source ne couvre pas ce titre');
  });

  it('une raison inconnue ne s’écrit pas, la ligne reste « non vérifiée »', () => {
    const body = structuredClone(PROD.body);
    body.lines[0].unavailable_reason = 'raison_future';
    const aixa = closeCheckView(body).rows[0];
    expect(aixa.checked).toBe(false);
    expect(aixa.reason).toBeNull();
  });

  it('corps sans liste de lignes : illisible, pas vide', () => {
    expect(closeCheckView({ shape_version: 'v1' }).state).toBe('malformed');
    expect(closeCheckView(null, { isError: true }).state).toBe('failed');
    expect(closeCheckView(undefined, { isLoading: true }).state).toBe('loading');
  });
});

describe('Cours vérifiés — le bloc', () => {
  it('production : quatre lignes recoupées sur cinq, AIXA.DE dit pourquoi elle ne l’est pas', () => {
    state.query = okq(PROD.body);
    render(<CloseCheckCard enabled />);
    expect(text()).toContain('4 lignes recoupées sur 5');
    expect(text()).toContain('aucune séance au-delà de 10 points de base');
    expect(text()).toContain('la seconde source ne couvre pas ce titre');
    expect(text()).toContain('Non vérifiée');
    expect(text()).toContain('28/12/2026');
    expect(text()).not.toMatch(/tout concorde|fiable|correct/i);
    expect(text()).not.toMatch(RAW_KEYS);
  });

  it('une séance au-delà du seuil est listée avec ses deux cours et son écart brut', () => {
    render(<CloseCheckCard enabled />);
    const rio = FX.lines.body.lines.find((l) => l.ticker === 'RIO').disagreements[0];
    expect(text()).toContain('1 séance signalée');
    expect(text()).toContain('21/12/2026');
    expect(text()).toContain('78,13');
    expect(text()).toContain('78,33');
    expect(text()).toContain('+25,00 pb');
    expect(rio.ecart_bps).toBeGreaterThan(10);
    // La séance absente d'un côté est nommée, pas comptée comme un accord.
    expect(text()).toContain('sans cours chez la seconde source : 14/12/2026');
    expect(text()).toContain('59 sur 60');
    expect(text()).not.toMatch(RAW_KEYS);
  });

  it('second avis muet : la ligne n’est pas vérifiée et peut l’être demain', () => {
    state.query = okq(FX.silent.body);
    render(<CloseCheckCard enabled />);
    expect(text()).toContain('1 ligne recoupée sur 3');
    expect(text()).toContain('la seconde source n’a rien répondu, elle peut répondre à nouveau');
  });

  it('seconde source non branchée : aucune ligne recoupée, la raison est dite', () => {
    state.query = okq(FX.unconfigured.body);
    render(<CloseCheckCard enabled />);
    expect(text()).toContain('0 ligne recoupée sur 3');
    expect(text()).toContain('la seconde source n’est pas branchée sur le serveur');
    expect(text()).not.toContain('aucune séance au-delà');
  });

  it('portefeuille vide : une phrase, aucun tableau', () => {
    state.query = okq(FX.empty.body);
    render(<CloseCheckCard enabled />);
    expect(text()).toContain('Aucune ligne ouverte à vérifier');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('panne de la route : le bloc le dit, sans inventer de cause', () => {
    state.query = { data: undefined, isLoading: false, isError: true };
    render(<CloseCheckCard enabled />);
    expect(screen.getByText('Impossible de charger les cours vérifiés')).toBeTruthy();
  });

  it('le hook reçoit `enabled` tel quel', () => {
    state.query = { data: undefined, isLoading: true, isError: false };
    render(<CloseCheckCard enabled={false} />);
    expect(state.enabled).toContain(false);
  });
});
