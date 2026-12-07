// F102 : Valorisation, Pairs et Qualité disent qu'un ratio manque parce que
// l'historique est amputé autour d'une division d'actions, et pas par une panne.
// Corps des VRAIES routes (`gen_ratios_division_2026_12_07.py`, SITM le jour de
// sa division) : vues et blocs réels, aucun transport.
import { describe, it, expect, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import F from '../scripts/fixtures/ratios_division_2026_12_07.json';
import { PeersBlock, ValuationBandsBlock } from '../src/components/valuation/RelativeValuationBlocks';
import ShareholderReturnsBlock from '../src/components/valuation/ShareholderReturnsBlock';
import { AltmanBlock, PiotroskiBlock, QualityHeader } from '../src/components/quality/QualityBlocks';
import { qualityView, yearDetail } from '../src/utils/quality';
import { relativeValuationView, shareholderReturnsView, valuationBandsView } from '../src/utils/valuation';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeEach(cleanup);

const DIVISION = /division d’actions/;
const PASSAGER = /passager/i;
const PANNE = /n’a pas répondu|source de prix indisponible/;

const text = (node) => render(node).container.textContent;
const bands = (k) => text(<ValuationBandsBlock view={valuationBandsView(F[k].body)} symbol="X" />);
const returns = (k) => text(<ShareholderReturnsBlock view={shareholderReturnsView(F[k].body)} />);
const peers = (body) => text(<PeersBlock view={relativeValuationView(body)} />);
const quality = (k, Block) => {
  const view = qualityView(F[k].body);
  return text(Block === QualityHeader ? <QualityHeader view={view} symbol="X" /> : <Block detail={yearDetail(view)} />);
};

const BLOCS = [
  ['bandes', () => bands('bandes'), () => bands('panne_bandes')],
  ['rendement actionnaire', () => returns('rendement'), () => returns('panne_rendement')],
  ['qualité, en-tête', () => quality('qualite', QualityHeader), () => quality('panne_qualite', QualityHeader)],
  ['qualité, Piotroski', () => quality('qualite', PiotroskiBlock), () => quality('panne_qualite', PiotroskiBlock)],
];

describe('historique amputé, ratios absents', () => {
  it.each(BLOCS)('%s : division, passager, pas une panne', (_, amputated) => {
    const t = amputated();
    expect(t).toMatch(DIVISION);
    expect(t).toMatch(PASSAGER);
    expect(t).not.toMatch(PANNE);
  });

  it.each(BLOCS)('%s : une vraie panne reste une panne', (_, _amputated, down) => {
    const t = down();
    expect(t).toMatch(PANNE);
    expect(t).not.toMatch(DIVISION);
  });

  it('la veille aussi', () => expect(bands('bandes_veille')).toMatch(DIVISION));

  it('Altman Z d’origine : la même raison', () => {
    const t = quality('qualite', AltmanBlock);
    expect(t).toMatch(DIVISION);
    expect(t).not.toMatch(PANNE);
  });

  it('bandes : ne dit plus qu’aucun exercice ne porte le multiple', () => {
    expect(bands('bandes')).not.toContain('Aucun exercice ne porte ce multiple');
  });
});

describe('pairs', () => {
  it('émetteur amputé : ses quatre cases le disent', () => {
    const t = peers(F.pairs.body);
    expect(t.match(/division d’actions/g)).toHaveLength(4);
    expect(t).not.toMatch(PANNE);
  });

  it('un pair amputé est nommé avec sa raison', () => {
    const t = peers(F.pairs_un_ampute.body);
    expect(t).toMatch(/1 pair sans aucun multiple, hors des médianes/);
    expect(t).toMatch(/SITM : historique de cours incomplet[^.]*division d’actions/);
  });

  it('un pair sans multiple pour une autre cause garde la sienne', () => {
    const t = peers(F.pairs_durables.body);
    expect(t).toMatch(/CBRS : comptes ou cours non chargés/);
    expect(t).not.toMatch(DIVISION);
  });

  it('serveur d’avant D136, ou aucun pair écarté : rien', () => {
    const body = structuredClone(F.pairs_un_ampute.body);
    body.data.peers.peers_not_comparable = {};
    expect(peers(body)).not.toContain('sans aucun multiple');
    delete body.data.peers.peers_not_comparable;
    expect(peers(body)).not.toContain('sans aucun multiple');
  });
});
