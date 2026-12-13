/**
 * F122 — notre valeur en bourse et celle de la cotation, côte à côte (back D163).
 * Fixture des vraies routes : `gen_ecart_capitalisation_2026_12_13.py`.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PeersBlock, ValuationBandsBlock } from '../src/components/valuation/RelativeValuationBlocks';
import { relativeValuationView, valuationBandsView } from '../src/utils/valuation';
import fixture from '../scripts/fixtures/ecart_capitalisation_2026_12_13.json';

const PRORATA =
  'La moyenne d’un exercice ne compte les actions émises en cours d’année qu’au prorata.';
const INTERDIT = /d’accord|alerte|attention|erreur|faux/i;

const bandes = (symbol) => valuationBandsView(fixture[symbol].bands);
const pairs = (symbol) => relativeValuationView(fixture[symbol].relative);
const texte = (id) => screen.getByTestId(id).textContent.replace(/\s/g, ' ');
const monter = (view, symbol = 'EG') => render(<ValuationBandsBlock view={view} symbol={symbol} />);

beforeEach(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(cleanup);

describe('F122 — Bandes', () => {
  it('EG : les deux montants, leur source, leur date et le rapport au même cours', () => {
    monter(bandes('EG'));
    const t = texte('ecart-capitalisation');
    expect(t).toContain('28,89 Md');
    expect(t).toContain('14,38 Md');
    expect(t).toContain('26/02/2026');
    expect(t).toContain('11/12/2026');
    expect(t).toContain('yfinance');
    expect(t).toContain('11/12/2026 à 21:00 UTC');
    expect(t).toContain('2,01 fois');
    expect(t).toContain('calculés sur la première');
    expect(t).not.toContain(PRORATA);
    expect(t).not.toMatch(INTERDIT);
  });

  it('NAVN : comptée sur la moyenne diluée, la phrase du prorata reste', () => {
    monter(bandes('NAVN'), 'NAVN');
    const t = texte('ecart-capitalisation');
    expect(t).toContain('3,15 Md');
    expect(t).toContain('8,51 Md');
    expect(t).toContain('0,37 fois');
    expect(t).toContain(PRORATA);
  });

  it('BSX : aucune valeur de notre côté, la raison et jamais un rapport', () => {
    monter(bandes('BSX'), 'BSX');
    const t = texte('ecart-capitalisation');
    expect(t).toContain('63,72 Md');
    expect(t).toContain('Pas de rapport : aucune valeur en bourse n’est calculée ici');
    expect(t).not.toMatch(/fois|calculés sur la première/);
    expect(t).not.toMatch(INTERDIT);
  });

  it('une capitalisation cotée en sous-unité ne porte aucune unité', () => {
    const servi = structuredClone(fixture.EG.bands);
    const check = servi.data.current.market_cap_check;
    Object.assign(check, { status: 'unavailable', ratio: null, reason: 'quote_currency_differs' });
    check.quoted.currency = 'GBp';
    monter(valuationBandsView(servi));
    const t = texte('ecart-capitalisation');
    expect(t).toContain('autre devise');
    expect(t).not.toMatch(/GBp|£/);
  });

  it('serveur sans le champ : aucun bloc', () => {
    const servi = structuredClone(fixture.EG.bands);
    delete servi.data.current.market_cap_check;
    monter(valuationBandsView(servi));
    expect(screen.queryByTestId('ecart-capitalisation')).toBeNull();
  });
});

describe('F122 — Pairs', () => {
  it('EG : le rapport de l’émetteur et de chaque pair, dans l’ordre servi', () => {
    render(<PeersBlock view={pairs('EG')} />);
    const t = texte('ecart-capitalisation-pairs');
    expect(t).toContain('Émetteur : 2,01');
    for (const s of ['RNR : 1,09', 'AXS : 1,03', 'ACGL : 1,10', 'HG : 1,01']) {
      expect(t).toContain(s);
    }
    expect(t).not.toMatch(INTERDIT);
  });

  it('un rapport absent montre sa raison', () => {
    render(<PeersBlock view={pairs('NAVN')} />);
    expect(texte('ecart-capitalisation-pairs')).toContain(
      'ASAN : aucune valeur en bourse n’est calculée ici'
    );
  });

  it('serveur sans le champ : aucune liste', () => {
    const servi = structuredClone(fixture.EG.relative);
    delete servi.data.peers.market_cap_checks;
    render(<PeersBlock view={relativeValuationView(servi)} />);
    expect(screen.queryByTestId('ecart-capitalisation-pairs')).toBeNull();
  });
});
