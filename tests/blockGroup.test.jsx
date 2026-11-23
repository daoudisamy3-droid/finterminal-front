import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import BlockGroup from '../src/components/panel/BlockGroup';
import { useUiStore } from '../src/stores/uiStore';

// Porté du labo (lot 3, vague 1, tâche 4). `user-event` n'est pas une
// dépendance de ce dépôt : les gestes passent par `fireEvent`.

const BLOCKS = [
  { id: 'a', label: 'Risque', render: () => <p>contenu-a</p> },
  { id: 'b', label: 'Stress tests historiques', render: () => <p>contenu-b</p> },
  { id: 'c', label: 'Contexte macro', render: () => <p>contenu-c</p> },
];

const setup = (props = {}) =>
  render(<BlockGroup id="g" label="Blocs du risque" layout="stack" blocks={BLOCKS} {...props} />);

const radio = (name) => screen.getByRole('radio', { name });

beforeEach(() => {
  act(() => useUiStore.setState({ solo: {} }));
});

describe('BlockGroup', () => {
  it('« Tout » est coché par défaut et les trois blocs sont rendus', () => {
    setup();
    expect(screen.getByRole('radiogroup', { name: 'Blocs du risque' })).toBeTruthy();
    expect(radio('Tout').getAttribute('aria-checked')).toBe('true');
    for (const t of ['contenu-a', 'contenu-b', 'contenu-c']) expect(screen.getByText(t)).toBeTruthy();
  });

  it('un clic isole un seul bloc, le radio est coché', () => {
    setup();
    fireEvent.click(radio('Stress tests historiques'));
    expect(radio('Stress tests historiques').getAttribute('aria-checked')).toBe('true');
    expect(radio('Tout').getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('contenu-b')).toBeTruthy();
    expect(screen.queryByText('contenu-a')).toBeNull();
    expect(screen.queryByText('contenu-c')).toBeNull();
  });

  it('retour à « Tout » : les trois blocs reviennent', () => {
    setup();
    fireEvent.click(radio('Contexte macro'));
    fireEvent.click(radio('Tout'));
    expect(screen.getAllByText(/contenu-/)).toHaveLength(3);
  });

  it('un bloc isolé disparu retombe sur « Tout », jamais une page vide', () => {
    setup();
    act(() => useUiStore.getState().setSolo('g', 'inexistant'));
    expect(radio('Tout').getAttribute('aria-checked')).toBe('true');
    expect(screen.getAllByText(/contenu-/)).toHaveLength(3);
  });

  it('flèche droite depuis « Tout » coche le premier bloc, gauche revient', () => {
    setup();
    fireEvent.keyDown(radio('Tout'), { key: 'ArrowRight' });
    expect(radio('Risque').getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByText('contenu-b')).toBeNull();
    fireEvent.keyDown(radio('Risque'), { key: 'ArrowLeft' });
    expect(radio('Tout').getAttribute('aria-checked')).toBe('true');
  });

  it('un seul arrêt de tabulation : le radio coché', () => {
    setup();
    expect(radio('Tout').tabIndex).toBe(0);
    expect(radio('Risque').tabIndex).toBe(-1);
  });

  it('le choix est propre à chaque groupe et n’est pas persisté', () => {
    setup();
    fireEvent.click(radio('Risque'));
    expect(useUiStore.getState().solo).toEqual({ g: 'a' });
    const raw = localStorage.getItem('ft-ui') ?? '{}';
    expect(raw).not.toContain('solo');
  });

  it('un bloc non affiché n’est pas monté (sa requête ne part pas)', () => {
    let montes = 0;
    const blocks = [
      { id: 'a', label: 'A', render: () => { montes += 1; return <p>a</p>; } },
      { id: 'b', label: 'B', render: () => <p>b</p> },
    ];
    render(<BlockGroup id="h" label="x" blocks={blocks} />);
    fireEvent.click(screen.getByRole('radio', { name: 'B' }));
    const avant = montes;
    fireEvent.click(screen.getByRole('radio', { name: 'B' }));
    expect(montes).toBe(avant);
    expect(screen.queryByText('a')).toBeNull();
  });
});
