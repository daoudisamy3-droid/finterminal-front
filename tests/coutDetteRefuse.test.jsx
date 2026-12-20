import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WaccBlock } from '../src/components/valuation/IntrinsicValueBlocks';
import { dcfView } from '../src/utils/valuation';
import fixture from '../scripts/fixtures/dcf_cout_dette_refuse_2026_12_20.json';

const bloc = (symbole) => render(<WaccBlock view={dcfView(fixture[symbole])} />);

const raison = () => screen.queryByText(/pas un taux d’emprunt/);
const ecarte = () => screen.queryByText(/Quotient écarté/);

describe('F150 : un coût de la dette refusé dit pourquoi', () => {
  it.each([
    ['ESLT', '143,99 %'],
    ['RKLB', '91,64 %'],
  ])('%s : la raison, puis le quotient écarté et son plafond', (symbole, quotient) => {
    bloc(symbole);
    expect(raison().textContent).toContain('plus de la moitié de la dette lue');
    expect(ecarte().textContent.replace(/[\u00a0\u202f]/g, ' ')).toBe(
      `Quotient écarté : ${quotient} (plafond 50,00 %)`,
    );
  });

  it('le quotient écarté ne devient jamais le coût de la dette', () => {
    const kd = dcfView(fixture.ESLT).costOfCapital.costOfDebt;
    expect([kd.shown, kd.value, kd.text]).toEqual([false, null, '—']);
  });

  it('TTAN : dette à zéro, la raison est écrite et rien n’est écarté', () => {
    bloc('TTAN');
    expect(screen.getByText(/pas de taux d’emprunt à mesurer/)).toBeTruthy();
    expect(raison()).toBeNull();
    expect(ecarte()).toBeNull();
  });

  it('EOG : taux servi, ni raison ni quotient écarté', () => {
    bloc('EOG');
    expect(dcfView(fixture.EOG).costOfCapital.costOfDebt.shown).toBe(true);
    expect(raison()).toBeNull();
    expect(ecarte()).toBeNull();
  });
});
