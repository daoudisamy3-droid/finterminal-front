// F120 : les quatre états de l'agenda, sur la sortie de la vraie route.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/agenda_2026_12_12.json';
import Agenda from '../src/components/news/Agenda';

const query = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/useAgenda', () => ({ useAgenda: () => query.value }));

const served = (body) => ({ isLoading: false, isError: false, data: body });
const show = () => render(<MemoryRouter><Agenda /></MemoryRouter>);

beforeEach(cleanup);

describe('agenda', () => {
  it('liste les dates et filtre par famille', () => {
    query.value = served(FX.reelle.body);
    const { container } = show();
    expect(container.querySelectorAll('[data-event]').length).toBe(FX.reelle.body.entries.length);
    fireEvent.click(screen.getByRole('button', { name: /^Dividendes/ }));
    const families = new Set([...container.querySelectorAll('[data-event]')].map((e) => e.dataset.event));
    expect([...families]).toEqual(['dividendes']);
  });

  it('dit sous la liste ce qui manque', () => {
    query.value = served(FX.muette.body);
    show();
    expect(screen.getByText(/Aucune date à montrer/)).toBeTruthy();
    expect(screen.getAllByText(/Source muette/).length).toBe(6);
  });

  it('dit le chargement et la panne', () => {
    query.value = { isLoading: true, isError: false };
    show();
    expect(screen.getByText(/jusqu’à une minute/)).toBeTruthy();
    cleanup();
    query.value = { isLoading: false, isError: true };
    show();
    expect(screen.getByText(/n’a pas pu être lu/)).toBeTruthy();
  });
});
