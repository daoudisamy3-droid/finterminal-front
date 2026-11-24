import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import VirtualList, { VIRTUAL_THRESHOLD } from '../src/components/virtual/VirtualList.jsx';
import DataTable from '../src/components/table/DataTable.jsx';
import { readMarketNews } from '../src/utils/marketNews';
import newsFixture from '../scripts/fixtures/market_news_2026_10_04.json';
import transactionsFixture from '../scripts/fixtures/transactions_2026_09_07.json';

// F4-d (tâche 4 de la vague 2 du labo). Au-delà de 50 éléments, seules les
// lignes visibles sont montées ; en deçà, le DOM est celui d'avant. Revue du
// plan, point 4 : un fil de 100 actualités, une longue liste, le clavier, et
// un lien qui reste un vrai `<a>`. Les données sont celles des vraies routes :
// les 100 articles du fil Finnhub figé, les 26 transactions figées.

const news = vi.hoisted(() => ({ value: { isLoading: true, isError: false, data: undefined } }));
vi.mock('../src/hooks/useMarketNews', () => ({ useMarketNews: () => news.value }));
const tx = vi.hoisted(() => ({ value: { isLoading: true, isError: false, data: undefined } }));
vi.mock('../src/hooks/useTransactions', () => ({
  useTransactions: () => tx.value,
  useDeleteTransaction: () => ({ mutate: () => {}, isPending: false }),
}));
vi.mock('../src/components/portfolio/TransactionForm', () => ({ default: () => null }));

import NewsPage from '../src/pages/NewsPage';
import TransactionsTable from '../src/components/portfolio/TransactionsTable';

// jsdom ne mesure rien : le cadre fenêtré mesure 600 px de haut (lu par
// `clientHeight`), chaque ligne 50 (lue par `offsetHeight`).
const FRAME = 600;
const ROW = 50;
const saved = {};
beforeAll(() => {
  for (const [prop, get] of [
    ['clientHeight', function () { return this.hasAttribute('data-virtual-list') ? FRAME : 0; }],
    ['clientWidth', function () { return this.hasAttribute('data-virtual-list') ? 800 : 0; }],
    ['offsetHeight', () => ROW],
  ]) {
    saved[prop] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop)
      ?? Object.getOwnPropertyDescriptor(Element.prototype, prop);
    Object.defineProperty(HTMLElement.prototype, prop, { configurable: true, get });
  }
});
afterAll(() => {
  for (const prop of Object.keys(saved)) {
    if (saved[prop]) Object.defineProperty(HTMLElement.prototype, prop, saved[prop]);
    else delete HTMLElement.prototype[prop];
  }
});

const articles = readMarketNews(newsFixture.feed).articles;
const wrap = (ui) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {ui}
  </QueryClientProvider>
);
const scrollTo = (el, top) => {
  Object.defineProperty(el, 'scrollTop', { configurable: true, value: top });
  act(() => {
    fireEvent.scroll(el);
  });
};

describe('VirtualList', () => {
  it('le fil figé compte 100 articles, au-delà du seuil de 50', () => {
    expect(VIRTUAL_THRESHOLD).toBe(50);
    expect(articles).toHaveLength(100);
  });

  it('10 éléments : rendu plein, sans cadre à défilement', () => {
    const { container } = render(
      <VirtualList
        items={articles.slice(0, 10)}
        renderItem={(a) => a.headline}
        className="space-y-3"
        estimateSize={ROW}
        ariaLabel="Liste"
      />,
    );
    expect(container.querySelectorAll('li')).toHaveLength(10);
    expect(container.firstChild.tagName).toBe('UL');
    expect(container.firstChild.className).toBe('space-y-3');
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('50 éléments, le seuil : encore plein', () => {
    const { container } = render(
      <VirtualList items={articles.slice(0, 50)} renderItem={(a) => a.headline} estimateSize={ROW} ariaLabel="Liste" />,
    );
    expect(container.querySelectorAll('li')).toHaveLength(50);
  });

  it('100 éléments : moins de 60 montés, dans un cadre nommé et focalisable', () => {
    render(
      <VirtualList items={articles} renderItem={(a) => a.headline} estimateSize={ROW} ariaLabel="Articles" />,
    );
    const frame = screen.getByRole('region', { name: 'Articles' });
    expect(frame).toHaveAttribute('tabindex', '0');
    const mounted = frame.querySelectorAll('li');
    expect(mounted.length).toBeGreaterThan(0);
    expect(mounted.length).toBeLessThan(60);
    // L'ordre reçu, à partir du premier.
    expect(mounted[0].textContent).toBe(articles[0].headline);
    expect(mounted[1].textContent).toBe(articles[1].headline);
  });

  it('défiler jusqu’en bas monte le dernier élément, et plus le premier', () => {
    render(
      <VirtualList items={articles} renderItem={(a) => a.headline} estimateSize={ROW} ariaLabel="Articles" />,
    );
    const frame = screen.getByRole('region', { name: 'Articles' });
    scrollTo(frame, ROW * articles.length - FRAME);
    const texts = [...frame.querySelectorAll('li')].map((li) => li.textContent);
    expect(texts.at(-1)).toBe(articles.at(-1).headline);
    expect(texts).not.toContain(articles[0].headline);
    expect(texts.length).toBeLessThan(60);
  });
});

describe('Actualités › Marché : le fil de 100 articles', () => {
  it('ne monte que les cartes visibles, dans l’ordre servi, liens intacts', () => {
    news.value = { isLoading: false, isError: false, data: newsFixture.feed };
    render(wrap(<NewsPage panel="marche" />));
    const frame = screen.getByRole('region', { name: 'Articles du fil du marché' });
    const links = within(frame).getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    expect(links.length).toBeLessThan(60);
    expect(links[0]).toHaveAttribute('href', articles[0].url);
    for (const a of links) {
      expect(a.tagName).toBe('A');
      expect(a).toHaveAttribute('target', '_blank');
      expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    }
    // Le compte servi reste celui du lot, pas celui des cartes montées.
    expect(screen.getByText(/Lot servi : 100 articles/)).toBeInTheDocument();
  });
});

describe('DataTable fenêtrée', () => {
  const columns = [
    { key: 'headline', label: 'Titre', align: 'left' },
    { key: 'sourceName', label: 'Source', align: 'left' },
  ];
  const virtual = { ariaLabel: 'Tableau long', estimateSize: ROW };

  it('100 lignes : un tableau valide, en-tête collé, deux espaceurs muets', () => {
    const { container } = render(<DataTable columns={columns} rows={articles} virtual={virtual} />);
    const frame = screen.getByRole('region', { name: 'Tableau long' });
    expect(frame).toHaveAttribute('tabindex', '0');
    expect(container.querySelectorAll('table')).toHaveLength(1);
    expect(container.querySelector('thead')).toHaveClass('sticky', 'top-0', 'bg-bg-card');
    const body = container.querySelector('tbody');
    const real = body.querySelectorAll('tr:not([data-virtual-spacer])');
    expect(real.length).toBeGreaterThan(0);
    expect(real.length).toBeLessThan(60);
    expect(real[0].firstChild.textContent).toBe(articles[0].headline);
    // En haut de liste : seul l'espaceur du bas tient la hauteur.
    const spacers = body.querySelectorAll('tr[data-virtual-spacer]');
    expect(spacers).toHaveLength(1);
    expect(spacers[0]).toHaveAttribute('aria-hidden', 'true');
    expect(spacers[0].firstChild).toHaveAttribute('colspan', '2');

    scrollTo(frame, ROW * 50);
    expect(body.querySelectorAll('tr[data-virtual-spacer]')).toHaveLength(2);
  });

  it('le tri reste celui du modèle : la première ligne montée suit le clic', () => {
    render(<DataTable columns={columns} rows={articles} virtual={virtual} sortable />);
    fireEvent.click(screen.getByRole('button', { name: /Titre/ }));
    const first = [...articles].map((a) => a.headline).sort((a, b) => a.localeCompare(b, 'fr'))[0];
    const body = screen.getByRole('region', { name: 'Tableau long' }).querySelector('tbody');
    expect(body.querySelector('tr:not([data-virtual-spacer])').firstChild.textContent).toBe(first);
  });

  it('sous le seuil, l’option ne change rien au DOM', () => {
    const rows = articles.slice(0, 26);
    const plain = render(<DataTable columns={columns} rows={rows} />).container.innerHTML;
    const opt = render(<DataTable columns={columns} rows={rows} virtual={virtual} />).container.innerHTML;
    expect(opt).toBe(plain);
  });
});

describe('Portefeuille › Transactions : le registre figé de 26 lignes', () => {
  it('reste en rendu plein, toutes ses lignes montées', () => {
    tx.value = { isLoading: false, isError: false, data: Object.values(transactionsFixture) };
    const { container } = render(wrap(<TransactionsTable />));
    expect(screen.queryByRole('region', { name: 'Registre des transactions' })).toBeNull();
    expect(container.querySelectorAll('tbody tr')).toHaveLength(26);
  });
});
