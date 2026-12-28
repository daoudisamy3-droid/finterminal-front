// F171-4 : petits libellés de l'audit, lot 4 (Marchés). Z4-5, Z4-7, Z4-8, Z4-9.
// Corps des VRAIES routes du back le 28/12/2026 (`gen_marches_f171_4_2026_12_28.py`).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import X from '../scripts/fixtures/marches_f171_4_2026_12_28.json';
import IndicesTable from '../src/components/markets/indices/IndicesTable';
import IndicesKpiBanner from '../src/components/markets/indices/IndicesKpiBanner';
import CommodityCard from '../src/components/markets/commodities/CommodityCard';
import CommoditiesKpiBanner from '../src/components/markets/commodities/CommoditiesKpiBanner';
import { missingPerformances, sessionDays, sessionsSentence } from '../src/utils/marketSession';
import { commodityQuote } from '../src/utils/commodityUnits';

const indices = X.indices.body.data;
const seanceManquante = X.indices_seance_manquante.body.data;
const commodities = X.commodities.body.data;

describe('Z4-5 : performances 5 j et 1 m retirées par le back (D209)', () => {
  it('le tableau nomme l’indice et la raison, jamais le code', () => {
    render(<IndicesTable data={seanceManquante} />);
    const note = screen.getByTestId('missing-performance').textContent;
    expect(note).toContain('pour Nikkei 225 : une séance récente manque');
    expect(note).not.toContain('previous_session_missing');
  });

  it('aucune performance retirée : aucune note', () => {
    render(<IndicesTable data={indices} />);
    expect(screen.queryByTestId('missing-performance')).toBeNull();
  });

  it('code inconnu : gardé tel quel plutôt que tu', () => {
    const groups = missingPerformances([
      { label: 'Nikkei 225', entry: { performance_unavailable_reason: 'code_futur' } },
      { label: 'CAC 40', entry: {} },
    ]);
    expect(groups).toEqual([{ reason: 'code_futur', labels: ['Nikkei 225'] }]);
  });
});

describe('Z4-7 : la moyenne et la plus forte variation disent leur séance', () => {
  it('le 28/12 au soir, deux places en sont au 24/12 : la phrase le dit', () => {
    render(<IndicesKpiBanner data={indices} />);
    expect(screen.getByTestId('average-sessions').textContent).toBe(
      'Séances du 24/12 et du 28/12 : la dernière de chaque place, pas un même jour'
    );
    expect(screen.getByText('Moyenne de 12 indices, hors VIX')).toBeTruthy();
    expect(screen.queryByText(/Perf moyenne jour|Meilleur du jour/)).toBeNull();
  });

  it('la plus forte variation est l’ASX 200, du 24/12', () => {
    render(<IndicesKpiBanner data={indices} />);
    expect(screen.getByText('ASX 200')).toBeTruthy();
    expect(screen.getByTestId('best-session').textContent).toBe(' · Séance du 24/12');
  });

  it('une seule séance : une phrase courte ; aucune : rien', () => {
    expect(sessionsSentence(sessionDays([indices.CAC40, indices.DAX]))).toBe('Séance du 28/12');
    expect(sessionsSentence(sessionDays([]))).toBeNull();
  });
});

describe('Z4-8 / Z4-9 : unité mesurée et cents de dollar', () => {
  it('or : dollars par once troy', () => {
    render(<CommodityCard commodityKey="GOLD" item={commodities.GOLD} />);
    expect(screen.getByTestId('commodity-unit').textContent).toBe('USD / once troy');
    expect(screen.queryByTestId('commodity-cents')).toBeNull();
  });

  it('cuivre : dollars par livre, pas par tonne', () => {
    render(<CommodityCard commodityKey="COPPER" item={commodities.COPPER} />);
    expect(screen.getByTestId('commodity-unit').textContent).toBe('USD / livre');
  });

  it('blé servi en USX : 537,5 cents écrits 5,38 dollars par boisseau, et la note le dit', () => {
    const { container } = render(<CommodityCard commodityKey="WHEAT" item={commodities.WHEAT} />);
    expect(screen.getByTestId('commodity-unit').textContent).toBe('USD / boisseau');
    expect(screen.getByTestId('commodity-cents').textContent).toContain('cents de dollar (USX)');
    expect(container.textContent).toContain('5,38');
    expect(container.textContent).not.toContain('537,5');
  });

  it('cas dérivé : un blé servi en dollars n’est pas divisé par 100', () => {
    const q = commodityQuote({ ...commodities.WHEAT, currency: 'USD', price: 5.375 });
    expect(q.price).toBe(5.375);
    expect(q.centsNote).toBeNull();
    expect(q.unitText).toBe('USD / boisseau');
  });

  it('symbole sans unité mesurée (repli TwelveData) : la devise seule', () => {
    expect(commodityQuote({ ...commodities.WHEAT, symbol: 'ZW/USD', currency: 'USD' }).unitText).toBe('USD');
  });

  it('le bandeau ne dit plus « USD » en dur', () => {
    const { container } = render(<CommoditiesKpiBanner data={commodities} />);
    expect(container.textContent).toContain('USD / once troy');
    expect(container.textContent).toContain('USD / baril');
    expect(container.textContent).toContain('USD / livre');
  });
});
