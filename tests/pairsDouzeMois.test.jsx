import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { PeersBlock } from '../src/components/valuation/RelativeValuationBlocks';
import { relativeValuationView } from '../src/utils/valuation';
import { ttmReasonLabel } from '../src/components/valuation/labels';
import fixture from '../scripts/fixtures/pairs_douze_mois_2026_12_20.json';
import avantD228 from '../scripts/fixtures/relative_valuation_2026_12_05.json';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const corps = (s) => fixture[s].body;
const monter = (payload) => render(<PeersBlock view={relativeValuationView(payload)} />).container;
const ligne = (root, base, multiple) =>
  root.querySelector(`[data-basis="${base}"] [data-multiple="${multiple}"]`);
const copie = (x) => JSON.parse(JSON.stringify(x));

describe('F154 : la comparaison aux pairs sur douze mois', () => {
  it('EOG : deux tableaux, chacun nommé, les chiffres du back', () => {
    const root = monter(corps('EOG'));
    expect(root.querySelector('[data-basis="exercice"]').textContent).toContain(
      'Dernier exercice clos de chacun',
    );
    expect(root.querySelector('[data-basis="douze-mois"]').textContent).toContain(
      'Douze derniers mois déposés',
    );
    expect(ligne(root, 'exercice', 'ev_ebitda').textContent).toContain('+25');
    const douze = ligne(root, 'douze-mois', 'ev_ebitda').textContent;
    expect(douze).toContain('5,23');
    expect(douze).toContain('+1,1');
    expect(ligne(root, 'douze-mois', 'pe').textContent).toContain('9,43');
  });

  it('EOG : la fenêtre de la cible et celle des pairs sont dites', () => {
    const texte = monter(corps('EOG')).querySelector('[data-basis="douze-mois"]').textContent;
    expect(texte).toContain('arrêtés au 30/09/2026');
  });

  it('P/B : absent sur douze mois, dit à côté, présent dans l’exercice', () => {
    const root = monter(corps('EOG'));
    expect(ligne(root, 'douze-mois', 'pb')).toBeNull();
    expect(ligne(root, 'exercice', 'pb')).not.toBeNull();
    expect(root.querySelector('[data-basis="douze-mois"]').textContent).toContain(
      'Le P/B n’a pas de version sur douze mois',
    );
  });

  it('EOG : le pair sorti de la médiane est nommé avec sa raison en français', () => {
    const root = monter(corps('EOG'));
    const sortis = ligne(root, 'douze-mois', 'pfcf').querySelector('[data-left-out]').textContent;
    expect(sortis).toContain('OXY');
    expect(sortis).toContain('corrigé ses chiffres');
    expect(sortis).not.toContain('prior_year_to_date_restated');
    expect(ligne(root, 'douze-mois', 'pe').querySelector('[data-left-out]')).toBeNull();
    expect(ligne(root, 'exercice', 'pfcf').querySelector('[data-left-out]')).toBeNull();
  });

  it('PODD : un signe qui s’inverse entre les deux bases se lit sur les deux', () => {
    const root = monter(corps('PODD'));
    expect(ligne(root, 'exercice', 'pfcf').textContent).toContain('-40,00 %');
    expect(ligne(root, 'douze-mois', 'pfcf').textContent).toMatch(/\+46,8/);
  });

  it('KO : la médiane perdue sur douze mois est dite, pas un tiret muet', () => {
    const root = monter(corps('KO'));
    const pe = ligne(root, 'douze-mois', 'pe');
    expect(pe.textContent).toContain('PEP');
    expect(pe.textContent).toContain('trop ancien');
    expect(pe.textContent).not.toContain('fewer_than_three_comparable_peers');
    expect(pe.textContent).not.toContain('Raison servie');
    // l'exercice garde sa médiane de P/E : les deux bases ne sont jamais mêlées
    expect(ligne(root, 'exercice', 'pe').textContent).toContain('+32,3');
  });

  it('RIO : sans douze mois pour la cible, la cause est écrite, aucun code brut', () => {
    const payload = corps('RIO');
    const root = monter(payload);
    const texte = root.querySelector('[data-basis="douze-mois"]').textContent;
    expect(texte).toContain('non calculés');
    expect(texte).not.toContain('foreign_private_issuer_adr_ratio_unknown');
    expect(texte).not.toContain('Raison servie');
  });

  it.each(['EOG', 'PODD', 'KO', 'RIO'])('%s : aucun code brut à l’écran', (s) => {
    const texte = monter(corps(s)).textContent;
    expect(texte).not.toMatch(/_[a-z]+_[a-z]+/);
  });

  it('toutes les raisons de sortie de la médiane ont leur phrase', () => {
    [
      'latest_interim_not_published_under_same_tag',
      'prior_year_to_date_restated',
      'prior_year_to_date_not_in_same_filing',
      'trailing_window_too_old',
      'trailing_window_not_available',
      'missing_inputs',
    ].forEach((code) => {
      expect(ttmReasonLabel(code)).toBeTruthy();
      expect(ttmReasonLabel(code)).not.toContain(code);
    });
  });

  it('un code de sortie inconnu garde son code', () => {
    const payload = copie(corps('EOG'));
    payload.data.peers.ttm.multiples.pfcf.peers_left_out = { OXY: 'raison_neuve' };
    const texte = ligne(monter(payload), 'douze-mois', 'pfcf').textContent;
    expect(texte).toContain('raison_neuve');
  });

  it('serveur d’avant D228-2 : un seul tableau, rien d’annoncé en plus', () => {
    const payload = { ...avantD228.TTAN.body };
    expect(payload.data.peers.ttm).toBeUndefined();
    const root = monter(payload);
    expect(root.querySelector('[data-basis="douze-mois"]')).toBeNull();
    expect(root.textContent).not.toContain('Douze derniers mois');
    expect(root.textContent).not.toContain('Dernier exercice clos de chacun');
  });
});
