// F108 : le jour d'une division d'actions, une série déjà divisée qui ne porte
// pas sa division est refusée (back D144) ; Valorisation, Pairs et Qualité le
// disent. Corps des VRAIES routes (`gen_prix_refuse_division_2026_12_11.py`,
// BLNK le jour de son regroupement) : vues et blocs réels, aucun transport.
import { describe, it, expect, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import F from '../scripts/fixtures/prix_refuse_division_2026_12_11.json';
import { PeersBlock, ValuationBandsBlock } from '../src/components/valuation/RelativeValuationBlocks';
import ShareholderReturnsBlock from '../src/components/valuation/ShareholderReturnsBlock';
import { AltmanBlock, PiotroskiBlock, QualityHeader } from '../src/components/quality/QualityBlocks';
import { qualityView, yearDetail } from '../src/utils/quality';
import { relativeValuationView, shareholderReturnsView, valuationBandsView } from '../src/utils/valuation';
import * as Q from '../src/components/quality/labels';
import * as V from '../src/components/valuation/labels';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeEach(cleanup);

const REFUSE = 'split_not_yet_in_price_series';
const DIT = /sans avoir encore enregistré la division/;
const PASSAGER = /passager/i;
const AUTRE = /n’a pas répondu|source de prix indisponible|historique de cours incomplet/i;

const text = (node) => render(node).container.textContent;
const quality = (Block) => {
  const view = qualityView(F.qualite.body);
  return text(Block === QualityHeader ? <QualityHeader view={view} symbol="BLNK" /> : <Block detail={yearDetail(view)} />);
};

describe('prix refusé le jour d’une division', () => {
  it.each([
    ['valorisation', V.valuationReasonLabel],
    ['case de l’émetteur', V.ownMultipleReasonLabel],
    ['cours des bandes', V.marketDataReasonLabel],
    ['score de qualité', Q.qualityReasonLabel],
    ['cours de la qualité', Q.marketDataReasonLabel],
  ])('%s : la table a sa phrase', (_, label) => {
    expect(label(REFUSE)).toMatch(DIT);
    expect(label(REFUSE)).toMatch(PASSAGER);
  });

  it.each([
    ['bandes', () => text(<ValuationBandsBlock view={valuationBandsView(F.bandes.body)} symbol="BLNK" />)],
    ['rendement actionnaire', () => text(<ShareholderReturnsBlock view={shareholderReturnsView(F.rendement.body)} />)],
    ['qualité, en-tête', () => quality(QualityHeader)],
    ['qualité, Piotroski', () => quality(PiotroskiBlock)],
    ['qualité, Altman', () => quality(AltmanBlock)],
  ])('%s : dit, passager, ni panne ni historique amputé', (_, bloc) => {
    const t = bloc();
    expect(t).toMatch(DIT);
    expect(t).toMatch(PASSAGER);
    expect(t).not.toMatch(AUTRE);
  });

  it('pairs : les quatre cases de l’émetteur le disent', () => {
    const t = text(<PeersBlock view={relativeValuationView(F.pairs.body)} />);
    expect(t.match(/sans avoir encore enregistré la division/g)).toHaveLength(4);
    expect(t).not.toContain('raison non précisée');
  });
});
