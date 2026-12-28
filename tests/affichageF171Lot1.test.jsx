// F171, lot 1 (audit d'affichage du 25/12, constats Z1-7 à Z1-11), sur les
// corps de production lus au MCP le 28/12 (`affichage_f171_1_2026_12_28.json`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import fx from '../scripts/fixtures/affichage_f171_1_2026_12_28.json';
import { readCalendarDates, PAIR_INVERTED_SENTENCE } from '../src/utils/calendarDates.js';
import { filingAlertsView } from '../src/utils/filingAlerts.js';
import { impliedVolatilityView, strikeCellText } from '../src/utils/impliedVolatility.js';
import { checkView } from '../src/utils/exclusions.js';
import { islamicFundsView, netAssetsShareText } from '../src/utils/islamicFunds.js';

const calendar = { current: null };
vi.mock('../src/hooks/useTickerCalendarDates', () => ({ useTickerCalendarDates: () => calendar.current }));
const alerts = { current: null };
vi.mock('../src/hooks/useTickerFilingAlerts', () => ({ useTickerFilingAlerts: () => alerts.current }));

import KeyDatesCard from '../src/components/calendar/KeyDatesCard.jsx';
import FilingAlertsPane from '../src/components/filings/FilingAlertsPane.jsx';

// Ce que `fetchTickerData` rend d'un 404 out_of_coverage.
const novo = fx['filing_alerts_NOVO-B.CO'];
const novoFetched = { unavailable: true, detail: novo.detail, symbol: novo.symbol };

describe('Z1-7 — Dates clés : paiement servi avant le détachement', () => {
  beforeEach(() => {
    calendar.current = null;
  });

  it('NESN.SW (`pair_consistent: false`) : la carte le dit sous le paiement', () => {
    const data = readCalendarDates(fx['calendar_dates_NESN.SW']);
    expect(data.pairInverted).toBe(true);
    calendar.current = { data, isLoading: false, isError: false };
    render(<KeyDatesCard symbol="NESN.SW" />);
    expect(screen.getByText('24/04/2025 (passé)')).toBeTruthy();
    expect(screen.getByText('20/04/2026 (passé)')).toBeTruthy();
    expect(screen.getByTestId('key-dates-pair-inverted').textContent).toBe(PAIR_INVERTED_SENTENCE);
  });

  it('`pair_consistent` `true` ou `null` : aucune phrase', () => {
    for (const value of [true, null]) {
      const body = structuredClone(fx['calendar_dates_NESN.SW']);
      body.data.pair_consistent = value;
      calendar.current = { data: readCalendarDates(body), isLoading: false, isError: false };
      const { unmount } = render(<KeyDatesCard symbol="NESN.SW" />);
      expect(screen.queryByTestId('key-dates-pair-inverted')).toBeNull();
      unmount();
    }
  });
});

describe('Z1-8 — Alertes de dépôt : le refus ne nomme aucune cause', () => {
  it('NOVO-B.CO : la raison est le detail servi, jamais « il ne dépose pas »', () => {
    const view = filingAlertsView(novoFetched);
    expect(view.state).toBe('unavailable');
    expect(view.reason).toBe(novo.detail);
    alerts.current = { data: view, isLoading: false, isError: false };
    const { container } = render(<FilingAlertsPane symbol="NOVO-B.CO" />);
    const text = container.textContent;
    expect(text).toContain('Alertes de dépôt');
    expect(text).toContain('Ce n’est pas un incident');
    expect(text).toContain("NOVO-B.CO n'est pas un ticker US.");
    expect(text).not.toMatch(/ne dépose pas/);
  });
});

describe('Z1-9 — Volatilité implicite : un strike par jambe quand ils diffèrent', () => {
  const view = impliedVolatilityView(fx.implied_volatility_EOG);
  const [first, far] = view.termStructure.points;

  it('EOG 31/12/2026 : call 148, put 147, les deux nommés', () => {
    expect(strikeCellText(first)).toBe('call 148,00 · put 147,00');
  });

  it('EOG 17/12/2027 : le put à 135 ne se lit plus sous le strike 150', () => {
    expect(strikeCellText(far)).toBe('call 150,00 · put 135,00');
  });

  it('deux strikes égaux ou une seule jambe : un seul nombre', () => {
    expect(strikeCellText({ ...first, put: { ...first.put, strike: 148 } })).toBe('148,00');
    expect(strikeCellText({ ...first, put: null })).toBe('148,00');
    expect(strikeCellText({ ...first, call: null })).toBe('147,00');
    expect(strikeCellText({ call: null, put: null })).toBe('—');
  });
});

describe('Z1-10 — Exclusions : des listes, pas des entrées', () => {
  it('BA servi : deux entrées de deux sources → « sur 2 liste(s) »', () => {
    const v = checkView(fx.exclusions_check);
    expect(v.rows[0].status).toBe('sur 2 liste(s) publiée(s)');
    expect(v.rows[1].status).toBe('sur aucune des 7 listes lues');
  });

  // Construit à partir de la ligne BA servie : aucun des vingt symboles lus le
  // 28/12 n'avait deux entrées d'une même source (le constat est « incertain »).
  it('deux entrées d’une même source → une liste, et le nombre d’entrées à part', () => {
    const body = structuredClone(fx.exclusions_check);
    const ba = body.data.symbols[0];
    ba.memberships = [ba.memberships[1], { ...ba.memberships[1], company_name: 'Boeing Defense', matched_as: 'Boeing Defense' }];
    ba.sources_hit = ['klp'];
    expect(checkView(body).rows[0].status).toBe('sur 1 liste(s) publiée(s) — 2 entrées');
  });

  it('`sources_hit` absent : les sources distinctes des entrées', () => {
    const body = structuredClone(fx.exclusions_check);
    const ba = body.data.symbols[0];
    ba.memberships = [ba.memberships[1], { ...ba.memberships[1], company_name: 'Boeing Defense' }];
    delete ba.sources_hit;
    expect(checkView(body).rows[0].status).toBe('sur 1 liste(s) publiée(s) — 2 entrées');
  });
});

describe('Z1-11 — Fonds islamiques : une petite part n’est jamais « 0,00 % »', () => {
  it('EOG chez SPUS et HLAL : « 0,20 % », inchangé', () => {
    const v = islamicFundsView(fx.islamic_funds_EOG);
    expect(netAssetsShareText(v.funds[0].percentOfNetAssets)).toBe('0,20 %');
    expect(netAssetsShareText(v.funds[1].percentOfNetAssets)).toBe('0,20 %');
  });

  it('sous 0,01 % : le premier chiffre significatif', () => {
    expect(netAssetsShareText(0.004)).toBe('0,004 %');
    expect(netAssetsShareText(0.0004)).toBe('0,0004 %');
    expect(netAssetsShareText(0.01)).toBe('0,01 %');
  });

  it('absent reste « — »', () => {
    expect(netAssetsShareText(null)).toBe('—');
  });
});
