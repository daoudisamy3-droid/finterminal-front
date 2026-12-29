import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { AltmanBlock } from '../src/components/quality/QualityBlocks';
import { qualityView, yearDetail } from '../src/utils/quality';
import { tearSheetView } from '../src/utils/tearSheet';
import { reconstructedNote, reconstructionRuleText } from '../src/utils/reconstructedInputs';
import fixture from '../scripts/fixtures/passif_reconstruit_2026_12_29.json';

// F178 : vraies routes `/quality?years=2` et `/tear-sheet` (back D33), EOG qui
// ne publie pas son total des dettes, AAPL témoin qui le publie.

const altmanRow = (symbole) =>
  tearSheetView(fixture[symbole].tear)
    .rubrics.flatMap((r) => r.rows)
    .find((r) => r.key === 'altman_z');

const ecranAltman = (symbole, annee) => {
  const view = qualityView(fixture[symbole].quality);
  const detail = yearDetail(view, annee ?? view.years[0].fiscal_year);
  return { detail, text: render(<AltmanBlock detail={detail} />).container.textContent };
};

describe('F178 : un Z″ bâti sur un total des dettes reconstruit le dit', () => {
  it('la fixture est celle de la vraie route : EOG reconstruit, AAPL non', () => {
    expect(fixture.EOG.tear.data.rubrics.quality.altman_z.reconstructed_inputs).toEqual(['liabilities[2025]']);
    expect(fixture.AAPL.tear.data.rubrics.quality.altman_z.reconstructed_inputs).toEqual([]);
  });

  it('EOG, fiche synthèse : la mention suit le Z″, en français', () => {
    const row = altmanRow('EOG');
    expect(row.served).toBe(true);
    expect(row.text).toBe('4,50');
    expect(row.notes).toContain('total des dettes (2025) recalculé, non publié');
    expect(row.notes.join(' ')).not.toMatch(/liabilities|\[/);
  });

  it('AAPL, fiche synthèse : rien quand le total est publié', () => {
    expect(altmanRow('AAPL').notes.join(' ')).not.toContain('recalculé');
  });

  it('EOG, onglet Qualité : la mention sous le Z″ et la règle mesurée, sur chaque exercice', () => {
    for (const annee of [2025, 2024]) {
      const { detail, text } = ecranAltman('EOG', annee);
      expect(detail.altman.z2.reconstructed).toBe(`total des dettes (${annee}) recalculé, non publié`);
      expect(text).toContain(`Total des dettes (${annee}) recalculé, non publié`);
      // Les chiffres sont ceux du corps servi, jamais réécrits.
      expect(text).toContain('passif et fonds propres − fonds propres (minoritaires compris) − fonds propres temporaires');
      expect(text).toContain('95,36 %');
    }
  });

  it('EOG, onglet Qualité : le Z d’origine, non calculé, ne porte aucune mention', () => {
    const { detail } = ecranAltman('EOG');
    expect(detail.altman.z.shown).toBe(false);
    expect(detail.altman.z.reconstructed).toBeNull();
  });

  it('AAPL, onglet Qualité : ni mention ni règle, alors que la règle est servie', () => {
    expect(fixture.AAPL.quality.data.liabilities_reconstruction).not.toBeNull();
    const { detail, text } = ecranAltman('AAPL');
    expect(detail.altman.reconstructionRule).toBeNull();
    expect(text).not.toContain('recalculé');
    expect(text).not.toContain('Recalcul');
  });

  it('un score non affiché ne dit rien, même si la liste est servie', () => {
    const corps = structuredClone(fixture.EOG.quality);
    const z2 = corps.data.years[0].altman.z_double_prime;
    z2.value = null;
    z2.status = 'missing_inputs';
    const detail = yearDetail(qualityView(corps), corps.data.years[0].fiscal_year);
    expect(detail.altman.z2.reconstructed).toBeNull();
    expect(detail.altman.reconstructionRule).toBeNull();
  });

  it('liste absente (back d’avant D33), vide, ou poste inconnu', () => {
    expect(reconstructedNote(undefined)).toBeNull();
    expect(reconstructedNote([])).toBeNull();
    // Un poste inconnu reste nommé : le taire cacherait un recalcul.
    expect(reconstructedNote(['poste_neuf[2025]'])).toBe('poste_neuf (2025) recalculé, non publié');
    expect(reconstructedNote(['liabilities[2025]', 'liabilities[2024]'])).toBe(
      'total des dettes (2025), total des dettes (2024) recalculés, non publiés',
    );
  });

  it('règle absente ou sans précision', () => {
    expect(reconstructionRuleText(null)).toBeNull();
    expect(reconstructionRuleText({ formula: 'a − b' })).toBe('Recalcul : a − b.');
  });
});
