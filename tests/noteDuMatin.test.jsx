// F118 : les quatre états de la note du matin, sur la sortie de la vraie route.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import FX from '../scripts/fixtures/morning_note_2026_12_12.json';
import MorningNote from '../src/components/news/MorningNote';

const query = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/useMorningNote', () => ({ useMorningNote: () => query.value }));

const served = (body) => ({ isLoading: false, isError: false, data: body });

beforeEach(cleanup);

describe('note du matin', () => {
  it('montre les six blocs dans l’ordre servi', () => {
    query.value = served(FX.reelle.body);
    const { container } = render(<MorningNote />);
    const ids = [...container.querySelectorAll('[data-block]')].map((e) => e.dataset.block);
    expect(ids).toEqual(FX.reelle.body.blocks.map((b) => b.id));
    expect(screen.getByText('Matériaux')).toBeTruthy();
    expect(screen.getByText(/Non couverts.*6525\.T/)).toBeTruthy();
    expect(screen.getByText(/Aucune note sur la période \(253 connues/)).toBeTruthy();
    expect(screen.getByText(/aucune source gratuite ne la sert/)).toBeTruthy();
  });

  it('distingue un bloc muet d’un bloc vide', () => {
    query.value = served(FX.sans_titre.body);
    render(<MorningNote />);
    expect(screen.getByText(/Aucun titre suivi n’est couvert/)).toBeTruthy();
    expect(screen.getByText(/La source a répondu : aucune ligne/)).toBeTruthy();
  });

  it('dit le chargement et la panne', () => {
    query.value = { isLoading: true, isError: false };
    render(<MorningNote />);
    expect(screen.getByText(/jusqu’à une minute/)).toBeTruthy();
    cleanup();
    query.value = { isLoading: false, isError: true };
    render(<MorningNote />);
    expect(screen.getByText(/n’a pas pu être lue/)).toBeTruthy();
  });
});
