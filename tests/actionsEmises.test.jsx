// F121 : quand le nombre d'actions déposé est celui des actions émises
// (rachetées comprises), Qualité et Valorisation disent pourquoi.
// Corps des VRAIES routes (`gen_actions_emises_2026_12_13.py`, BA, EOG témoin).
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';

// La cotation des bandes diluées (F72) n'est pas le sujet : aucune lecture.
vi.mock('../src/hooks/useTickerQuote', () => ({ useTickerQuote: () => ({ isLoading: true }) }));
import F from '../scripts/fixtures/actions_emises_2026_12_13.json';
import { ValuationBandsBlock } from '../src/components/valuation/RelativeValuationBlocks';
import ShareholderReturnsBlock from '../src/components/valuation/ShareholderReturnsBlock';
import { AltmanBlock, PiotroskiBlock } from '../src/components/quality/QualityBlocks';
import { qualityView, yearDetail } from '../src/utils/quality';
import { shareholderReturnsView, valuationBandsView } from '../src/utils/valuation';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeEach(cleanup);

const EMISES = /actions émises, rachetées comprises/;

const text = (node) => render(node).container.textContent;
const quality = (s, Block) => text(<Block detail={yearDetail(qualityView(F[`${s}_quality`]))} />);
const bands = (s) => text(<ValuationBandsBlock view={valuationBandsView(F[`${s}_valuation-bands`])} symbol={s} />);
const returns = (s) =>
  text(<ShareholderReturnsBlock view={shareholderReturnsView(F[`${s}_shareholder-returns`])} />);

const BLOCS = [
  ['Altman Z', (s) => quality(s, AltmanBlock)],
  ['Piotroski', (s) => quality(s, PiotroskiBlock)],
  ['bandes de multiples', bands],
  ['rendement actionnaire', returns],
];

describe('actions émises déposées à la place des actions en circulation', () => {
  it.each(BLOCS)('%s : BA le dit', (_, bloc) => expect(bloc('BA')).toMatch(EMISES));
  it.each(BLOCS)('%s : rien chez le témoin', (_, bloc) => expect(bloc('EOG')).not.toMatch(EMISES));
});
