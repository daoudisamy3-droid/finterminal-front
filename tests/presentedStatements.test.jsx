// R34-2 : les états « tels que publiés » rendus sur la fixture de la VRAIE route
// (`scripts/fixtures/presented_statements_2026_11_29.json`, back `#692`). Le
// smoke tourne sans back et ne voit que l'état d'erreur ; ici on lit ce que
// l'écran écrit sur des corps servis.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

import PresentedStatementsSection from '../src/components/fundamentals/PresentedStatementsSection';
import { extractPresentedStatements } from '../src/utils/presentedStatements';

const FIX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'presented_statements_2026_11_29.json'), 'utf8')
);
const asFetched = (e) =>
  e._http_status === 404 && e.error === 'out_of_coverage'
    ? { unavailable: true, detail: e.detail, symbol: e.symbol }
    : e;
const served = (key) => ({ data: extractPresentedStatements(asFetched(FIX[key])), isLoading: false, isError: false });
const flat = (t) => t.replace(/[  ]/g, ' ');
const page = () => flat(document.body.textContent);
const row = (concept) => document.querySelector(`tr[data-concept="${concept}"]`);
const show = (key) => render(<PresentedStatementsSection result={served(key)} />);

afterEach(cleanup);

describe('Tels que publiés, sur la vraie route', () => {
  it('EOG : la valeur du dépôt récent, le premier chiffre publié dit à côté', () => {
    show('EOG');
    const revenue = flat(row('us-gaap_RevenueFromContractWithCustomerIncludingAssessedTax').textContent);
    expect(revenue).toContain('19 669 000 000');
    expect(revenue).toContain('retraité · publié d’abord 18 642 000 000');
    expect(page()).toContain('10-K déposé le 24/02/2026');
    expect(page()).toContain('31/12/2025');
  });

  it('EOG : une ligne en déduction est dite, jamais retournée', () => {
    show('EOG');
    const capitalized = flat(row('us-gaap_InterestCostsCapitalizedAdjustment').textContent);
    expect(capitalized).toContain('présentée en déduction');
    expect(capitalized).toContain('86 000 000');
    expect(capitalized).not.toContain('-86 000 000');
  });

  it('EOG : un bénéfice par action garde ses décimales, la structure XBRL ne s’affiche pas', () => {
    show('EOG');
    expect(flat(row('us-gaap_EarningsPerShareBasic').textContent)).toContain('9,17');
    expect(flat(row('us-gaap_EarningsPerShareBasic').textContent)).toContain('13,31');
    expect(page()).not.toMatch(/\[(Abstract|Table|Axis|Domain|Line Items|Member)\]/);
  });

  it('VOXR : un changement de signe est nommé sur la ligne, jamais « retraité »', () => {
    show('VOXR');
    const line = flat(row('ifrs-full_KeyManagementPersonnelCompensationSharebasedPayment').textContent);
    expect(line).toContain('signe publié différent d’un dépôt à l’autre');
    expect(line).toContain('31/12/2024');
    expect(line).toContain('31/12/2022');
    expect(line).not.toContain('retraité');
    expect(line).toContain('-1 662 741');
  });

  it('CRWD : la ligne recodée est dite, le bilan se choisit, un vide reste « — »', () => {
    show('CRWD');
    expect(page()).toContain('même libellé sous un autre code');
    fireEvent.click(screen.getByRole('button', { name: 'Bilan' }));
    expect(flat(row('us-gaap_Assets').textContent)).toContain('11 086 684 000');
    expect(row('us-gaap_ShortTermInvestments').textContent).toContain('—');
    expect(row('us-gaap_RevenueFromContractWithCustomerExcludingAssessedTax')).toBeNull();
  });

  it('jeu périmé : l’âge de la dernière vérification est écrit', () => {
    show('EOG_stale');
    expect(page()).toContain('pas revérifiés depuis 30 jours');
  });

  it('hors du jeu : la phrase du serveur, aucun tableau', () => {
    show('AAPL');
    expect(page()).toContain('Le jeu ne couvre que la watchlist et les positions ouvertes');
    expect(document.querySelector('table')).toBeNull();
  });

  it('base injoignable : une panne, pas une absence', () => {
    show('store_unreachable');
    expect(page()).toContain('injoignable');
    expect(document.querySelector('table')).toBeNull();
  });

  it('AIXA.DE : le refus de couverture et sa raison servie', () => {
    show('AIXA.DE');
    expect(page()).toContain('AIXA.DE n\'est pas un symbole SEC');
    expect(page()).toContain('Ce n’est pas un incident');
  });

  it('lecture en échec', () => {
    render(<PresentedStatementsSection result={{ data: undefined, isLoading: false, isError: true }} />);
    expect(page()).toContain('États tels que publiés non lus');
  });
});
