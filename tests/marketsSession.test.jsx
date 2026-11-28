// Pages Marchés (F28) : la séance de chaque cours et la variation absente.
// Corps des VRAIES routes du back (`gen_markets_session_2026_11_28.py`).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import F from '../scripts/fixtures/markets_session_2026_11_28.json';

import EurUsdHero from '../src/components/markets/forex/EurUsdHero';
import ForexTable from '../src/components/markets/forex/ForexTable';
import IndicesTable from '../src/components/markets/indices/IndicesTable';
import IndicesHeatmap from '../src/components/markets/indices/IndicesHeatmap';
import IndicesKpiBanner from '../src/components/markets/indices/IndicesKpiBanner';
import CommodityCard from '../src/components/markets/commodities/CommodityCard';
import CommoditiesKpiBanner from '../src/components/markets/commodities/CommoditiesKpiBanner';
import PortfolioConnections from '../src/components/markets/shared/PortfolioConnections';

const data = (key) => F[key].body.data;
const NO_PREVIOUS = 'clôture précédente non servie par la source';
const NO_QUOTE = 'cotation officielle non servie par la source';

describe('EUR/USD', () => {
  it('dit sa séance et garde la flèche quand la variation est servie', () => {
    const { container } = render(<EurUsdHero data={data('forex')} />);
    expect(screen.getByText('Séance du 27/11')).toBeTruthy();
    expect(container.textContent).toMatch(/[▲▼]/);
  });

  it('sans variation : aucune flèche, la raison en français', () => {
    const { container } = render(<EurUsdHero data={data('forex_sans_variation')} />);
    expect(container.textContent).not.toMatch(/[▲▼]/);
    expect(screen.getByText(`Variation : ${NO_PREVIOUS}`)).toBeTruthy();
  });
});

describe('tableaux et cases', () => {
  it('le tableau des indices a une colonne Séance et nomme les variations absentes', () => {
    render(<IndicesTable data={data('indices_sans_variation')} />);
    expect(screen.getByText('Séance')).toBeTruthy();
    expect(screen.getAllByText('27/11')).toHaveLength(13);
    const note = screen.getByTestId('missing-change').textContent;
    expect(note).toContain(NO_PREVIOUS);
    expect(note).toContain(NO_QUOTE);
  });

  it('le tableau des devises date chaque paire, sans note quand tout est servi', () => {
    render(<ForexTable data={data('forex')} />);
    expect(screen.getAllByText('28/11').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('missing-change')).toBeNull();
  });

  it('chaque case d’indice dit sa séance', () => {
    render(<IndicesHeatmap data={data('indices')} />);
    expect(screen.getAllByText('Séance du 27/11').length).toBeGreaterThanOrEqual(12);
  });

  it('le bandeau des indices date le VIX et compte les indices réellement moyennés', () => {
    const { container } = render(<IndicesKpiBanner data={data('indices_sans_variation')} />);
    expect(container.textContent).toContain('Séance du 27/11');
    expect(container.textContent).toContain(NO_QUOTE);
    // 13 indices servis, le VIX hors moyenne, le DAX sans variation.
    expect(screen.getByText('Moyenne de 11 indices, hors VIX')).toBeTruthy();
  });

  it('aucune variation servie : pas de sentiment inventé', () => {
    const none = Object.fromEntries(
      Object.entries(data('indices')).map(([k, v]) => [k, { ...v, change: null, percent_change: null }]),
    );
    const { container } = render(<IndicesKpiBanner data={none} />);
    expect(container.textContent).not.toContain('Risk-Off');
    expect(screen.getByText('0/0 indices en hausse')).toBeTruthy();
  });
});

describe('matières premières', () => {
  it('la carte de l’or sans veille dit « — » et pourquoi', () => {
    const { container } = render(<CommodityCard commodityKey="GOLD" item={data('commodities_sans_variation').GOLD} />);
    expect(container.textContent).toContain(`— (${NO_PREVIOUS})`);
    expect(container.textContent).toContain('Séance du 27/11');
  });

  it('le bandeau date l’or, le WTI et le cuivre', () => {
    render(<CommoditiesKpiBanner data={data('commodities')} />);
    expect(screen.getAllByText('Séance du 27/11')).toHaveLength(3);
  });
});

describe('liens avec le portefeuille', () => {
  it('date les matières liées et nomme la variation absente', () => {
    const { container } = render(
      <PortfolioConnections data={F.macro_sans_variation.body} linkType="commodities" title="Liens" />,
    );
    expect(container.textContent).toContain('Brent · Séance du 27/11');
    expect(screen.getByTestId('missing-change').textContent).toContain('Brent');
  });
});
