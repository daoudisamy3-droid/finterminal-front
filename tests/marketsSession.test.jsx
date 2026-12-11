// Pages Marchés (F28) : la séance de chaque cours et la variation absente.
// Corps des VRAIES routes du back (`gen_markets_session_2026_11_28.py`).
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import F from '../scripts/fixtures/markets_session_2026_11_28.json';
import W from '../scripts/fixtures/markets_weekend_2026_12_05.json';
import B from '../scripts/fixtures/forex_base_2026_12_05.json';
import M from '../scripts/fixtures/markets_fermeture_2026_12_06.json';
import K from '../scripts/fixtures/commodities_contrat_2026_12_06.json';
import D from '../scripts/fixtures/commodities_desaccord_2026_12_11.json';
import V from '../scripts/fixtures/markets_base_2026_12_07.json';
import ClosesBasisNote from '../src/components/markets/forex/ClosesBasisNote';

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
const FERME = 'cotation publiée marché fermé (du vendredi 17 h au dimanche 17 h à New York), écartée : la veille n’est pas établie';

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

  it('aucune variation servie : pas de compte inventé', () => {
    const none = Object.fromEntries(
      Object.entries(data('indices')).map(([k, v]) => [k, { ...v, change: null, percent_change: null }]),
    );
    render(<IndicesKpiBanner data={none} />);
    expect(screen.getByTestId('day-counts').textContent).toBe('—');
    expect(screen.getByText('Sur 12 indices, hors VIX : 0 inchangé, 12 sans variation')).toBeTruthy();
  });
});

describe('comptes du jour sans jugement (F80)', () => {
  const JUGEMENTS = /Risk-O|Demande (forte|faible)|Sentiment|Mitigé/;
  const withChange = (key, name, percent_change) => ({
    ...data(key),
    [name]: { ...data(key)[name], percent_change },
  });

  it('les indices : le compte seul, le VIX à part', () => {
    const { container } = render(<IndicesKpiBanner data={data('indices')} />);
    expect(screen.getByTestId('day-counts').textContent).toBe('12 hausses · 0 baisse');
    expect(screen.getByText('Sur 12 indices, hors VIX : 0 inchangé, 0 sans variation')).toBeTruthy();
    expect(container.textContent).not.toMatch(JUGEMENTS);
  });

  it('les matières premières : hausses et baisses', () => {
    const { container } = render(<CommoditiesKpiBanner data={data('commodities')} />);
    expect(screen.getByTestId('day-counts').textContent).toBe('7 hausses · 2 baisses');
    expect(screen.getByText('Sur 9 matières premières : 0 inchangée, 0 sans variation')).toBeTruthy();
    expect(container.textContent).not.toMatch(JUGEMENTS);
  });

  it('une variation absente et une variation nulle sont comptées à part', () => {
    render(<CommoditiesKpiBanner data={withChange('commodities_sans_variation', 'SILVER', 0)} />);
    expect(screen.getByTestId('day-counts').textContent).toBe('4 hausses · 2 baisses');
    expect(screen.getByText('Sur 9 matières premières : 1 inchangée, 2 sans variation')).toBeTruthy();
  });

  it('le meilleur du jour prend la couleur de son signe', () => {
    const falls = Object.fromEntries(
      Object.entries(data('indices')).map(([k, v]) => [k, { ...v, percent_change: -Math.abs(v.percent_change) }]),
    );
    const colorOf = (d) => {
      const { unmount } = render(<IndicesKpiBanner data={d} />);
      const color = screen.getByTestId('best-change').style.color;
      unmount();
      return color;
    };
    expect(colorOf(falls)).not.toBe(colorOf(data('indices')));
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

describe('cotation du samedi écartée (F76)', () => {
  it('le tableau des devises dit pourquoi la variation manque et quel point est écarté', () => {
    const { container } = render(<ForexTable data={W.forex.body.data} />);
    expect(container.textContent).not.toContain('weekend_quote_discarded');
    const note = screen.getByTestId('missing-change').textContent;
    expect(note).toContain(FERME);
    expect(note).toContain('Point daté du 05/12, publié marché fermé, écarté : ');
    // La paire, pas le code Yahoo que le back sert sous `name`.
    expect(note).toContain('EUR/JPY (173,25)');
    expect(note).toContain('AUD/USD (0,6586)');
    expect(container.textContent).not.toContain('=X');
    expect(note).toContain('dernier échange du vendredi');
  });

  it('sans barre d’une heure : la ligne quotidienne est nommée', () => {
    render(<ForexTable data={W.forex_sans_barre.body.data} />);
    expect(screen.getByTestId('missing-change').textContent).toContain('dernière ligne quotidienne de semaine');
  });

  it('la paire de référence le dit aussi quand c’est elle qui est écartée', () => {
    // Le 05/12 EUR/USD n’était pas visée : le composant reçoit une autre paire servie à sa place.
    const { container } = render(<EurUsdHero data={{ 'EUR/USD': W.forex.body.data['AUD/USD'] }} />);
    expect(container.textContent).toContain('Point daté du 05/12, publié marché fermé, écarté : EUR / USD (0,6586)');
  });

  it('rien d’écarté : aucune ligne', () => {
    const { container } = render(<EurUsdHero data={W.forex.body.data} />);
    expect(container.textContent).not.toContain('écarté');
  });
});

describe('cotation publiée marché fermé, pas seulement un samedi (F91)', () => {
  // Vraie route lue le dimanche 06/12 (`gen_markets_fermeture_2026_12_06.py`) :
  // EUR/USD et EUR/GBP datées du vendredi 04/12 après 17 h à New York (D115),
  // GBP/USD du dimanche 06/12 avant la réouverture (D112), cinq du samedi.
  const D = M.forex.body.data;

  it('aucune phrase ne dit « samedi » ; chaque jour écarté est nommé', () => {
    render(<ForexTable data={D} />);
    const note = screen.getByTestId('missing-change').textContent;
    expect(note).not.toContain('samedi');
    expect(note).toContain(FERME);
    expect(note).toContain('Point daté du 04/12, publié marché fermé, écarté : EUR/USD (1,0830), EUR/GBP (0,8336)');
    expect(note).toContain('Point daté du 06/12, publié marché fermé, écarté : GBP/USD (1,2988)');
    expect(note).toContain('Point daté du 05/12, publié marché fermé, écarté : ');
  });

  it('la paire de référence, écartée un vendredi soir, dit le cours affiché', () => {
    const { container } = render(<EurUsdHero data={D} />);
    expect(container.textContent).toContain('Séance du 04/12');
    expect(container.textContent).toContain(`Variation : ${FERME}`);
    expect(container.textContent).toContain('Point daté du 04/12, publié marché fermé, écarté : EUR / USD');
  });
});

describe('base des performances des devises (F78)', () => {
  const NY = '17 h à New York';
  const OUVERTURE = 'proche de l’ouverture du jour, pas sa clôture';

  it('le tableau et la paire de référence disent la clôture de New York', () => {
    render(
      <>
        <EurUsdHero data={B.forex.body.data} />
        <ForexTable data={B.forex.body.data} />
      </>,
    );
    const notes = screen.getAllByTestId('closes-basis').map((n) => n.textContent);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatch(/^Plage sur 52 semaines : /);
    expect(notes[1]).toMatch(/^5 jours, 1 mois, plage 52 semaines et tendance 30 jours : /);
    for (const n of notes) {
      expect(n).toContain(NY);
      expect(n).not.toContain('Attention');
    }
  });

  it('sans barres d’une heure : un avertissement, jamais le code', () => {
    const { container } = render(<ForexTable data={B.forex_sans_heures.body.data} />);
    const note = screen.getByTestId('closes-basis').textContent;
    expect(note).toMatch(/^Attention — /);
    expect(note).toContain(OUVERTURE);
    expect(container.textContent).not.toContain('fx_daily_bar_near_open');
  });

  it('une seule paire en repli : elle est nommée', () => {
    const data = { ...B.forex.body.data, 'AUD/USD': B.forex_sans_heures.body.data['AUD/USD'] };
    render(<ForexTable data={data} />);
    const [a, b] = screen.getAllByTestId('closes-basis').map((n) => n.textContent);
    const repli = [a, b].find((n) => n.startsWith('Attention'));
    expect(repli).toContain('(AUD/USD)');
    expect(repli).not.toContain('EUR/USD');
  });

  it('serveur d’avant D105 : aucune phrase', () => {
    render(<ForexTable data={data('forex')} />);
    expect(screen.queryByTestId('closes-basis')).toBeNull();
  });
});

describe('contrat suivi par les matières premières (F93)', () => {
  const items = (d) => Object.entries(d).map(([label, entry]) => ({ label, entry }));

  it('la carte du blé nomme son contrat et son échéance', () => {
    const { container } = render(<CommodityCard commodityKey="WHEAT" item={K.commodities.body.data.WHEAT} />);
    expect(screen.getByTestId('futures-contract').textContent).toBe('Contrat ZWH27.CBT, échéance le 12/03/2027');
    expect(container.textContent).toContain('Depuis janvier');
    expect(container.textContent).not.toContain('YTD');
  });

  it('contrat non établi : la carte le dit, sans courbe ni performance', () => {
    const { container } = render(<CommodityCard commodityKey="NATGAS" item={K.commodities_sans_contrat.body.data.NATGAS} />);
    expect(screen.getByTestId('futures-contract').textContent).toBe('Contrat coté non établi');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('la note de l’onglet dit sur quoi reposent courbe et performances, jamais le code', () => {
    render(<ClosesBasisNote subject="Courbe" items={items(K.commodities.body.data)} />);
    const note = screen.getByTestId('closes-basis').textContent;
    expect(note).toContain('contrat à terme coté');
    expect(note).not.toContain('listed_contract');
    expect(note).not.toMatch(/^Attention/);
  });

  it('contrat non établi partout : un avertissement', () => {
    render(<ClosesBasisNote subject="Courbe" items={items(K.commodities_sans_contrat.body.data)} />);
    expect(screen.getByTestId('closes-basis').textContent).toMatch(/^Attention — Courbe : la source ne dit pas de façon fiable quel contrat/);
  });

  it('Brent coté sur un autre contrat que celui nommé (F110) : lui seul est signalé', () => {
    render(<ClosesBasisNote subject="Courbe" items={items(D.commodities.body.data)} />);
    const alerte = screen.getAllByTestId('closes-basis').map((n) => n.textContent).find((t) => t.startsWith('Attention'));
    expect(alerte).toContain('(BRENT)');
    expect(alerte).not.toContain('illisible');
    render(<CommodityCard commodityKey="BRENT" item={D.commodities.body.data.BRENT} />);
    expect(screen.getByTestId('futures-contract').textContent).toBe('Contrat coté non établi');
  });

  it('serveur d’avant D118 : ni contrat ni note', () => {
    render(<CommodityCard commodityKey="GOLD" item={data('commodities').GOLD} />);
    expect(screen.queryByTestId('futures-contract')).toBeNull();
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

// F94 : contre quoi la variation du jour est calculée (`change_basis`, D120 et D126).
// Vraies routes lues le lundi 07/12 vers 04:50 UTC (`gen_markets_base_2026_12_07.py`).
describe('base de la variation du jour', () => {
  it('nomme la seule paire calculée sur le pourcentage de Yahoo', () => {
    render(<ForexTable data={V.forex.body.data} />);
    const note = screen.getByTestId('change-basis').textContent;
    expect(note).toMatch(/^Variation du jour de USD\/CAD : la veille servie par Yahoo était le cours lui-même/);
    expect(note).not.toContain('EUR/USD');
  });

  it('tout contre la veille officielle : aucune note', () => {
    render(<IndicesTable data={V.indices.body.data} />);
    expect(screen.queryByTestId('change-basis')).toBeNull();
  });
});
