// F105 : le soir (17 h à New York - minuit à Londres), le cours d'une devise
// est celui du moment et les autres colonnes s'arrêtent à la clôture (back
// D116). Corps de la VRAIE route lu dans la fenêtre (`gen_forex_soir_2026_12_07.py`).
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import F from '../scripts/fixtures/forex_soir_2026_12_07.json';
import AVANT from '../scripts/fixtures/base_52_semaines_2026_12_07.json';
import EurUsdHero from '../src/components/markets/forex/EurUsdHero';
import ForexTable from '../src/components/markets/forex/ForexTable';

const SOIR = F.forex.body.data;
const texts = (id) => screen.queryAllByTestId(id).map((n) => n.textContent);
const ARRET =
  'arrêt à la clôture du 07/12, 17 h à New York. Le cours et la variation du jour, eux, sont ceux du moment.';

beforeEach(cleanup);

describe('devises, le soir', () => {
  it('le tableau date l’arrêt et la plage ne compte plus le cours du moment', () => {
    render(<ForexTable data={SOIR} />);
    expect(texts('stopped-row')).toEqual([`5 jours, 1 mois, plage 52 semaines et tendance 30 jours : ${ARRET}`]);
    expect(texts('year-range-basis')).toEqual([
      'Plage 52 semaines, plus haut et plus bas : ceux des clôtures, pas des cours touchés en séance.',
    ]);
  });

  it('la paire de référence aussi, son cours servi inchangé', () => {
    const { container } = render(<EurUsdHero data={SOIR} />);
    expect(texts('stopped-row')).toEqual([`Plage sur 52 semaines et position : ${ARRET}`]);
    expect(container.textContent).toContain('1,0877');
    expect(container.textContent).not.toContain('cours du moment compris');
  });

  it('une seule paire arrêtée : elle est nommée', () => {
    const data = Object.fromEntries(
      Object.entries(SOIR).map(([k, e]) => [k, k === 'USD/CHF' ? e : { ...e, last_row: { ...e.last_row, is_price: true } }])
    );
    render(<ForexTable data={data} />);
    expect(texts('stopped-row')).toHaveLength(1);
    expect(texts('stopped-row')[0]).toContain('(USD/CHF) : arrêt');
  });

  it('date absente : dite non servie', () => {
    const e = SOIR['EUR/USD'];
    render(<EurUsdHero data={{ 'EUR/USD': { ...e, last_row: { ...e.last_row, date: null } } }} />);
    expect(texts('stopped-row')[0]).toContain('arrêt à une clôture dont la date n’est pas servie, 17 h à New York');
  });
});

describe('devises, hors de la fenêtre', () => {
  it('serveur d’avant D116 : rien de neuf', () => {
    render(<ForexTable data={AVANT.forex.body.data} />);
    render(<EurUsdHero data={AVANT.forex.body.data} />);
    expect(texts('stopped-row')).toEqual([]);
    expect(texts('year-range-basis').every((t) => t.includes('cours du moment compris'))).toBe(true);
  });

  it('aucune donnée : aucun arrêt annoncé', () => {
    render(<ForexTable data={null} />);
    render(<EurUsdHero data={null} />);
    expect(texts('stopped-row')).toEqual([]);
  });
});
