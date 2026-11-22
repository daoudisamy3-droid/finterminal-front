import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';

// Porté du labo (lot 3, vague 1, tâche 1 ; correctif de version 3762ac5).
const html = readFileSync(resolve(__dirname, '..', 'index.html'), 'utf8');
const bootScript = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';

describe('thème clair / sombre', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    vi.resetModules();
  });

  it('le bouton bascule le thème, le persiste et change de libellé', async () => {
    const { default: ThemeToggle } = await import('../src/components/shell/ThemeToggle');
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole('button', { name: 'Passer au thème clair' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('ft-ui')).toContain('"light"');
    fireEvent.click(screen.getByRole('button', { name: 'Passer au thème sombre' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('un JSON corrompu dans ft-ui laisse le thème sombre, sans exception', async () => {
    localStorage.setItem('ft-ui', '{pas du json');
    const { useUiStore } = await import('../src/stores/uiStore');
    expect(useUiStore.getState().theme).toBe('dark');
  });

  it('un stockage qui lève (navigation privée, quota) laisse le sombre et le bouton marche', async () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('interdit');
    });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('interdit');
    });
    try {
      const { useUiStore } = await import('../src/stores/uiStore');
      expect(useUiStore.getState().theme).toBe('dark');
      useUiStore.getState().toggleTheme();
      expect(useUiStore.getState().theme).toBe('light');
      expect(document.documentElement.dataset.theme).toBe('light');
    } finally {
      spy.mockRestore();
      set.mockRestore();
    }
  });

  it('un thème stocké inconnu retombe sur le sombre', async () => {
    localStorage.setItem('ft-ui', JSON.stringify({ state: { theme: 'violet' }, version: 1 }));
    const { useUiStore } = await import('../src/stores/uiStore');
    expect(useUiStore.getState().theme).toBe('dark');
  });

  it('le thème clair stocké est relu au démarrage', async () => {
    localStorage.setItem('ft-ui', JSON.stringify({ state: { theme: 'light' }, version: 1 }));
    const { useUiStore } = await import('../src/stores/uiStore');
    expect(useUiStore.getState().theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('la barre d\'état porte le bouton', () => {
    const src = readFileSync(resolve(__dirname, '..', 'src/components/shell/StatusBar.jsx'), 'utf8');
    expect(src).toMatch(/<ThemeToggle \/>/);
  });
});

describe('index.html : thème posé avant le premier rendu', () => {
  const run = (stored) => {
    const doc = { documentElement: { dataset: {} } };
    new Function('localStorage', 'document', bootScript)({ getItem: () => stored }, doc);
    return doc.documentElement.dataset.theme;
  };

  it('lit ft-ui dans un try/catch et pose data-theme', () => {
    expect(bootScript).toContain('ft-ui');
    expect(bootScript).toMatch(/try\s*\{/);
    expect(bootScript).toMatch(/catch/);
    expect(bootScript).toContain('dataset.theme');
  });
  it('applique le clair si version 1', () => {
    expect(run(JSON.stringify({ state: { theme: 'light' }, version: 1 }))).toBe('light');
  });
  it('sombre sans stockage, sur un JSON corrompu, ou sur une autre version', () => {
    expect(run(null)).toBe('dark');
    expect(run('{pas du json')).toBe('dark');
    expect(run(JSON.stringify({ state: { theme: 'light' }, version: 2 }))).toBe('dark');
    expect(run(JSON.stringify({ state: { theme: 'light' } }))).toBe('dark');
  });
  it('un stockage qui lève donne le sombre', () => {
    const doc = { documentElement: { dataset: {} } };
    const storage = { getItem: () => { throw new Error('interdit'); } };
    new Function('localStorage', 'document', bootScript)(storage, doc);
    expect(doc.documentElement.dataset.theme).toBe('dark');
  });
  it('le fond du body suit le jeton, plus de noir en dur', () => {
    expect(html).toMatch(/body\s*\{\s*background-color:\s*var\(--ft-bg/);
  });
});
