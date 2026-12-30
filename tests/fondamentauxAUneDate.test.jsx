// F188 — Financiers › À une date : les quatre états de `AsOfSection`, sur les
// corps de la vraie route (`scripts/fixtures/fundamentals_as_of_2026_12_30.json`,
// `gen_fundamentals_as_of_2026_12_30.py`).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import AsOfSection from '../src/components/fundamentals/AsOfSection';
import FX from '../scripts/fixtures/fundamentals_as_of_2026_12_30.json';
const ok = (body) => ({ data: body, isLoading: false, isError: false, error: null, isPlaceholderData: false });
const flat = (s) => s.replace(/\s/g, ' ');
const text = () => flat(document.body.textContent);

const mount = (result, date = '2022-03-15', onDate = () => {}) =>
  render(<AsOfSection date={date} onDate={onDate} result={result} today="2026-12-30" />);

afterEach(cleanup);

describe('Financiers › À une date', () => {
  it('sans date : aucune lecture, une invitation', () => {
    mount({ data: undefined, isLoading: false, isError: false }, null);
    expect(text()).toContain('Choisis une date passée');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('chargement', () => {
    const { container } = mount({ data: undefined, isLoading: true, isError: false });
    expect(container.querySelector('table')).toBeNull();
    expect(text()).not.toContain('Choisis une date');
  });

  it('RIO au 15/03/2022 : la valeur d’alors et celle d’aujourd’hui côte à côte, l’exercice sur chaque ligne', () => {
    mount(ok(FX['RIO@2022-03-15'].body));
    const t = text();
    expect(t).toContain('RIO TINTO PLC');
    expect(t).toContain('tels que connus le 15/03/2022');
    expect(t).toContain('21 094 M $');
    expect(t).toContain('corrigé depuis : 21 115 M $ aujourd’hui (20-F du 23/02/2024)');
    expect(t).toContain('89 chiffre(s) connu(s) à cette date · 4 corrigé(s) depuis');
    expect(t).toContain('Rapport annuel suivant : 20-F déposé le 24/02/2023.');
    // Passif courant : l'exercice 2017 est écrit à côté de sa valeur.
    const row = screen.getByText('Passif courant').closest('tr');
    expect(row.textContent).toContain('2017');
    expect(t).toContain('non déposé à cette date');
    // Aucune flèche ni teinte de jugement.
    expect(t).not.toMatch(/[↑↓▲▼]/);
    expect(document.querySelector('[class*="semantic-positive"], [class*="semantic-negative"]')).toBeNull();
  });

  it('TTAN au 15/03/2024 : rien de connu, la raison et le premier rapport, jamais un tableau vide', () => {
    mount(ok(FX['TTAN@2024-03-15'].body), '2024-03-15');
    expect(text()).toContain('Aucun chiffre connu à cette date. Aucun rapport annuel n’avait encore été déposé');
    expect(text()).toContain('Rapport annuel suivant : 10-K déposé le 02/04/2025.');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('cotation non US : le refus du serveur, pas une panne', () => {
    const b = FX['RIO.L@2022-03-15'].body;
    mount(ok({ unavailable: true, detail: b.detail, symbol: b.symbol }));
    expect(text()).toContain('Ce n’est pas un incident');
    expect(text()).toContain('RIO.L n\'est pas un ticker US');
  });

  it('date refusée (422) : la phrase du serveur', () => {
    const error = { response: { status: 422, data: FX['RIO@future'].body } };
    mount({ data: undefined, isLoading: false, isError: true, error });
    expect(text()).toContain('la règle point-in-time ne voit pas l\'avenir');
  });

  it('autre erreur : indisponible, sans inventer de cause', () => {
    mount({ data: undefined, isLoading: false, isError: true, error: { response: { status: 503 } } });
    expect(text()).toContain('Les comptes à cette date n’ont pas pu être chargés.');
  });

  it('choisir une date la remonte telle quelle', () => {
    const onDate = vi.fn();
    const { container } = mount({ data: undefined, isLoading: false, isError: false }, null, onDate);
    const input = container.querySelector('input[type="date"]');
    expect(input.getAttribute('max')).toBe('2026-12-30');
    fireEvent.change(input, { target: { value: '2020-01-15' } });
    expect(onDate).toHaveBeenCalledWith('2020-01-15');
  });
});
