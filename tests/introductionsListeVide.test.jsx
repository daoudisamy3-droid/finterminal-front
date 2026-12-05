// F77 : une liste d'introductions vide ne veut pas dire « aucune » (back D104).
// Rendu sur les corps de la VRAIE route
// (`scripts/fixtures/ipo_calendar_2026_12_05.json`, réponses de Finnhub simulées).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, cleanup } from '@testing-library/react';
import IpoTab from '../src/components/markets/ipo/IpoTab';

let body;
vi.mock('../src/hooks/useMarketsIpoCalendar', () => ({
  useMarketsIpoCalendar: () => ({ isLoading: false, isError: false, data: body }),
}));

const ROUTE = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'ipo_calendar_2026_12_05.json'), 'utf8')
);

function textOf(served) {
  body = served;
  return render(<IpoTab />).container.textContent;
}

afterEach(cleanup);

describe('Marchés › IPO — liste vide et liste illisible', () => {
  it('liste vide : Finnhub n’en liste aucune, ce qui ne prouve rien', () => {
    const text = textOf(ROUTE.vide.body);
    expect(text).toContain('Finnhub ne liste aucune introduction en bourse sur les 30 prochains jours');
    expect(text).toContain('Ce n’est pas la preuve qu’aucune n’est prévue.');
    expect(text).not.toContain('Aucune introduction en bourse annoncée');
  });

  it.each([
    ['forme_inattendue', 'Finnhub a répondu dans une forme inattendue.'],
    ['source_muette', 'La lecture chez Finnhub a échoué.'],
    ['sans_client', 'Finnhub n’est pas configuré sur le serveur.'],
  ])('%s : sa propre phrase', (name, sentence) => {
    const text = textOf(ROUTE[name].body);
    expect(text).toContain('Calendrier des IPO indisponible');
    expect(text).toContain(`${sentence} Ce n’est pas l’absence d’introductions en bourse.`);
    // Les clés reçues sont un diagnostic du serveur, pas un texte d'écran.
    expect(text).not.toContain('error');
  });

  it('serveur d’avant D104, sans raison : la phrase d’avant', () => {
    expect(textOf({ source: 'none', data: [] })).toContain(
      'Finnhub n’a pas répondu ou n’est pas configuré sur le serveur. Ce n’est pas l’absence'
    );
  });

  it('raison inconnue : son code, aucune cause inventée', () => {
    const text = textOf({ source: 'none', data: [], unavailable_reason: 'autre_raison' });
    expect(text).toContain('Raison servie non reconnue : autre_raison. Ce n’est pas');
    expect(text).not.toContain('n’a pas répondu');
  });
});
