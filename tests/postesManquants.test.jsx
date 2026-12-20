import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import {
  AltmanBlock,
  BeneishBlock,
  DupontBlock,
  HistoryBlock,
  PiotroskiBlock,
  RoicBlock,
  SloanBlock,
} from '../src/components/quality/QualityBlocks';
import ShareholderReturnsBlock from '../src/components/valuation/ShareholderReturnsBlock';
import { qualityView, yearDetail } from '../src/utils/quality';
import { solvencyView } from '../src/utils/solvency';
import { coverageLine, shareholderReturnsView, valuationBandsView } from '../src/utils/valuation';
import { tearSheetView } from '../src/utils/tearSheet';
import fixture from '../scripts/fixtures/postes_manquants_2026_12_20.json';

// Codes réellement servis dans `missing_inputs` / `inputs_missing` par un corps.
const codesServis = (node) =>
  Object.entries(node ?? {}).flatMap(([k, v]) => {
    if ((k === 'missing_inputs' || k === 'inputs_missing') && Array.isArray(v)) return v;
    return v && typeof v === 'object' ? codesServis(v) : [];
  });

// Texte ET infobulles : la moitié des codes ne sortait que dans un `title`.
const toutLire = (element) => {
  const { container } = render(element);
  const bulles = [...container.querySelectorAll('[title]')].map((n) => n.getAttribute('title'));
  return [container.textContent, ...bulles].join('\n');
};

const ecranQualite = (symbole) => {
  const view = qualityView(fixture[symbole].quality);
  return view.years
    .map((y) => {
      const detail = yearDetail(view, y.fiscal_year);
      return toutLire(
        <>
          <DupontBlock detail={detail} />
          <RoicBlock detail={detail} currency={view.currency} />
          <PiotroskiBlock detail={detail} />
          <AltmanBlock detail={detail} />
          <BeneishBlock detail={detail} />
          <SloanBlock detail={detail} />
          <HistoryBlock view={view} selectedYear={y.fiscal_year} onSelectYear={() => {}} />
        </>,
      );
    })
    .join('\n');
};

const ecranRendement = (symbole) =>
  toutLire(<ShareholderReturnsBlock view={shareholderReturnsView(fixture[symbole].returns)} />);

const sansCode = (texte, corps) => {
  const codes = new Set(codesServis(corps).map((c) => c.replace(/\[.+\]$/, '')));
  // `capex` est aussi un mot des formules servies : seule sa forme de code
  // (suivie de l'année, ou en liste) est refusée.
  codes.forEach((c) =>
    expect(texte).not.toMatch(c === 'capex' ? /(: |, )capex\b/ : new RegExp(`\\b${c}\\b`)),
  );
};

const SYMBOLES = ['XOM', 'JPM', 'NAVN', 'RKLB'];

describe('F152 : un poste manquant est nommé en français sur toute la fiche', () => {
  it.each(SYMBOLES)('%s, Qualité : aucun code brut, infobulles comprises', (s) => {
    sansCode(ecranQualite(s), fixture[s].quality);
  });

  it.each(SYMBOLES)('%s, rendement pour l’actionnaire : aucun code brut', (s) => {
    sansCode(ecranRendement(s), fixture[s].returns);
  });

  it.each(SYMBOLES)('%s, bandes et solidité : aucun code brut', (s) => {
    const bandes = valuationBandsView(fixture[s].bands).bands.map((b) => b.missing);
    const sol = solvencyView(qualityView(fixture[s].quality));
    const lignes = [...bandes, ...sol.rows.map((r) => r.absenceText), sol.roic.absenceText];
    lignes.filter(Boolean).forEach((l) => expect(l).not.toMatch(/_|\[|\bcapex \(/));
  });

  it('XOM et NAVN, Qualité : le poste et son année', () => {
    expect(ecranQualite('XOM')).toContain('résultat opérationnel (2025)');
    const navn = ecranQualite('NAVN');
    // La précision du libellé et l'année partagent une seule parenthèse.
    expect(navn).toContain("actions en circulation (fin d'exercice, 2026)");
    expect(navn).toContain('Postes manquants : ');
    // La dette courante peut manquer alors que ses composantes sont publiées,
    // et hors US la source n'est pas le dépôt.
    expect(navn).not.toContain('Postes absents');
  });

  it('JPM, bandes : l’investissement absent du dépôt', () => {
    const pfcf = valuationBandsView(fixture.JPM.bands).bands.find((b) => b.key === 'pfcf');
    expect(pfcf.missing).toContain('investissement');
  });

  it('NAVN, rendement : un total calculé ici n’est pas dit « absent »', () => {
    const t = ecranRendement('NAVN');
    expect(t).toContain('il manque : ');
    expect(t).toContain('rachats d’actions nets (2026)');
    expect(t).toContain('dividendes versés');
    expect(t).not.toContain('absents : ');
  });

  it('NAVN, synthèse : mêmes mots que l’onglet Qualité', () => {
    const rows = tearSheetView(fixture.NAVN.tear).rubrics.flatMap((r) => r.rows);
    const texte = rows.flatMap((r) => r.notes).join('\n');
    expect(texte).toContain('postes manquants : ');
    expect(texte).toContain('dette courante (2026)');
    expect(texte).not.toMatch(/_|\[/);
    // Sans phrase, la carte écrirait le code de la raison servie.
    rows.filter((r) => !r.served).forEach((r) => expect(r.reasonText, r.reasonCode).toBeTruthy());
  });

  it('un code inconnu reste écrit plutôt que passé sous silence', () => {
    expect(coverageLine({ inputs_missing: ['poste_neuf'] })).toBe(
      'postes absents du dépôt : poste_neuf.',
    );
  });
});
