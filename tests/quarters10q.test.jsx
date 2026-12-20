// R2-3 : la section « Trimestres 10-Q » rendue sur la fixture des VRAIES routes
// (`scripts/fixtures/fundamentals_quarters_2026_11_23.json`). Le smoke tourne
// sans back et ne voit que l'état d'erreur ; ici on lit ce que l'écran écrit
// sur des payloads servis.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, within } from '@testing-library/react';

import Quarters10qSection from '../src/components/fundamentals/Quarters10qSection';
import { extractQuarters10q, yahooQuarterIndex } from '../src/utils/quarters10q';

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'fundamentals_quarters_2026_11_23.json'), 'utf8')
);
const asFetched = (e) =>
  e.http_status === 404 && e.body?.error === 'out_of_coverage'
    ? { unavailable: true, detail: e.body.detail, symbol: e.body.symbol }
    : e.body;
const ok = (data) => ({ data, isLoading: false, isError: false });
const witness = (s) => ok(extractQuarters10q(asFetched(FIX[s].quarters)));
const yahoo = (s) => ok(yahooQuarterIndex(asFetched(FIX[s].yahoo)));
const flat = (t) => t.replace(/[  ]/g, ' ');

afterEach(cleanup);

describe('Trimestres 10-Q, rendus sur les vraies routes', () => {
  it('EOG : le T2 2026 du 10-Q à côté de la case vide de Yahoo', () => {
    render(<Quarters10qSection result={witness('EOG')} yahooResult={yahoo('EOG')} />);
    const table = screen.getByText("Chiffre d'affaires").parentElement.querySelector('table');
    const row = within(table).getByText('30/06/2026').closest('tr');
    expect(flat(row.textContent)).toContain('8,62 Md $');
    expect(row.textContent).toContain('case vide chez Yahoo pour ce trimestre');
    expect(row.textContent).toContain('10-Q déposé le 04/08/2026');
    expect(document.body.textContent).toContain('Déposé à la SEC par EOG RESOURCES, INC.');
    expect(document.body.textContent).not.toMatch(/\bCIK 0000821189\b(?!\))/);
  });

  it('KR (F159) : « 16 semaines », la phrase, et la date de la colonne Yahoo', () => {
    const sem = JSON.parse(
      readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'quarters_semaines_2026_12_20.json'), 'utf8')
    );
    render(
      <Quarters10qSection
        result={ok(extractQuarters10q(sem.KR.quarters.body))}
        yahooResult={ok(yahooQuarterIndex(sem.KR.yahoo.body))}
      />
    );
    const table = screen.getByText('Résultat net').parentElement.querySelector('table');
    const long = within(table).getByText('23/05/2026').closest('tr');
    expect(long.textContent).toContain('16 semaines');
    expect(long.textContent).toContain('daté du 30/04/2026 par Yahoo');
    expect(within(table).getByText('15/08/2026').closest('tr').textContent).not.toContain('semaines');
    expect(document.body.textContent).toContain('ne se comparent pas');
    cleanup();
    render(<Quarters10qSection result={witness('EOG')} yahooResult={yahoo('EOG')} />);
    expect(document.body.textContent).not.toMatch(/16 semaines|daté du/);
  });

  it('XOM : la fusion est dite et chaque ligne porte son CIK', () => {
    render(<Quarters10qSection result={witness('XOM')} yahooResult={yahoo('XOM')} />);
    expect(document.body.textContent).toContain('Deux entités SEC pour ce ticker, fusionnées');
    expect(screen.getAllByText('CIK 0000034088').length).toBeGreaterThan(0);
    expect(screen.getAllByText('CIK 0002115436').length).toBeGreaterThan(0);
  });

  it('RIO : servi mais non lisible, une phrase et aucun tableau', () => {
    render(<Quarters10qSection result={witness('RIO')} yahooResult={undefined} />);
    expect(document.body.textContent).toContain('taxonomie ifrs-full');
    expect(document.querySelector('table')).toBeNull();
  });

  it('RIO.L : le refus de couverture avant l’erreur, raison du serveur', () => {
    render(<Quarters10qSection result={witness('RIO.L')} yahooResult={undefined} />);
    expect(document.body.textContent).toContain('RIO.L n\'est pas un ticker US.');
    expect(document.body.textContent).toContain('Ce n’est pas un incident');
  });

  it('Yahoo en panne : seule sa colonne tombe, le 10-Q reste', () => {
    render(
      <Quarters10qSection
        result={witness('EOG')}
        yahooResult={{ data: undefined, isLoading: false, isError: true }}
      />
    );
    expect(document.body.textContent).toContain('Trimestres Yahoo indisponibles pour le moment');
    expect(flat(document.body.textContent)).toContain('8,62 Md $');
  });

  it('chargement puis erreur du témoin', () => {
    const { container } = render(
      <Quarters10qSection result={{ isLoading: true, isError: false }} yahooResult={undefined} />
    );
    expect(container.querySelector('table')).toBeNull();
    cleanup();
    render(<Quarters10qSection result={{ isLoading: false, isError: true }} yahooResult={undefined} />);
    expect(document.body.textContent).toContain('Trimestres 10-Q indisponibles pour ce ticker');
  });
});
