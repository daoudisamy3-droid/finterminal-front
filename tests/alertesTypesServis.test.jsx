// F60 : le back sert vingt-cinq types (D89), l'écran en annonçait neuf.
// Corps de la vraie route (`gen_filing_alerts_2026_12_04.py`).
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import servis from '../scripts/fixtures/filing_alerts_2026_12_04.json';
import anciens from '../scripts/fixtures/filing_alerts_2026_09_18.json';

const state = { answer: null };
vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchTickerData: async () => state.answer,
}));

import FilingAlertsPane from '../src/components/filings/FilingAlertsPane.jsx';
import FilingAlertsBanner from '../src/components/overview/FilingAlertsBanner.jsx';
import { ALERT_SHORT_LABELS } from '../src/components/filings/alertLabels.js';

function monter(Composant, answer) {
  state.answer = answer;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Composant symbol="ARDX" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const attendre = (text) => screen.findByText(text, {}, { timeout: 4000 });
const RECENT = 'Dépôt le plus récent, hors des lignes ci-dessus';

describe('titres courts', () => {
  const types = servis.ARDX.body.data.definitions.map((d) => d.type);

  it('chaque type servi a son titre court, tous distincts', () => {
    expect(types.length).toBe(25);
    expect(types.filter((t) => !ALERT_SHORT_LABELS[t])).toEqual([]);
    expect(new Set(Object.values(ALERT_SHORT_LABELS)).size).toBe(Object.keys(ALERT_SHORT_LABELS).length);
  });

  it('aucun titre court sans type servi', () => {
    expect(Object.keys(ALERT_SHORT_LABELS).filter((t) => !types.includes(t))).toEqual([]);
  });
});

describe('le nombre de types vient du serveur', () => {
  it.each([
    ['vingt-cinq types', servis.ARDX.body, 25],
    ['un corps d’avant D89', anciens.AAPL, 9],
  ])('volet : %s', async (_cas, body, n) => {
    monter(FilingAlertsPane, body);
    expect(await attendre(`Les ${n} types suivis`)).toBeTruthy();
  });

  it('volet vide (RIO) : la phrase compte les types servis', async () => {
    const { container } = monter(FilingAlertsPane, servis.RIO.body);
    expect(await attendre(/Aucun dépôt des 25 formes suivies/)).toBeTruthy();
    expect(container.textContent).toContain('fermé à 25 types');
    expect(container.textContent).not.toMatch(/neuf (formes|types)/i);
  });

  it('bandeau vide (RIO) : même compte', async () => {
    const { container } = monter(FilingAlertsBanner, servis.RIO.body);
    expect(await attendre(/Aucun dépôt des 25 formes suivies/)).toBeTruthy();
    expect(container.textContent).toContain('fermé à 25 types');
  });
});

describe('bandeau : le dépôt le plus récent ne disparaît pas derrière l’ordre des types', () => {
  it('ARDX : la restructuration du 03/12 est montrée à part, sous les quatre lignes servies', async () => {
    monter(FilingAlertsBanner, servis.ARDX.body);
    const bloc = (await attendre(RECENT)).parentElement;
    expect(within(bloc).getAllByRole('listitem')).toHaveLength(1);
    expect(bloc.textContent).toContain('coûts d\'un retrait ou d\'un abandon d\'activité déclarés');
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    // 10 alertes servies, 4 + 1 montrées.
    expect(screen.getByText(/5 autre\(s\) alerte\(s\)/)).toBeTruthy();
  });

  it('CORZ, onze types présents : les deux rubriques du 30/11 sont montrées', async () => {
    monter(FilingAlertsBanner, servis.CORZ.body);
    const bloc = (await attendre(RECENT)).parentElement;
    expect(within(bloc).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText(/33 autre\(s\) alerte\(s\)/)).toBeTruthy();
  });

  it('AAPL : le plus récent est déjà dans les quatre lignes, rien n’est ajouté', async () => {
    monter(FilingAlertsBanner, servis.AAPL.body);
    expect(await attendre(/3 autre\(s\) alerte\(s\)/)).toBeTruthy();
    expect(screen.queryByText(RECENT)).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });
});
