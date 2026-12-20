import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import {
  DcfDirectBlock,
  FreeCashFlowBlock,
  WaccBlock,
} from '../src/components/valuation/IntrinsicValueBlocks';
import { dcfView } from '../src/utils/valuation';
import { DCF_TERM_LABELS } from '../src/components/valuation/labels';
import fixture from '../scripts/fixtures/dcf_postes_manquants_2026_12_20.json';

const texte = (Bloc, symbole, payload = fixture[symbole]) =>
  render(<Bloc view={dcfView(payload)} />).container.textContent;

const copie = (symbole) => JSON.parse(JSON.stringify(fixture[symbole]));

describe('F151 : ce qui manque au coût du capital est nommé en français', () => {
  it('RKLB : un coût de la dette écarté n’est pas un poste absent du dépôt', () => {
    const t = texte(WaccBlock, 'RKLB');
    expect(t).toContain(
      'Il manque au calcul : coût de la dette (calculé puis écarté), taux d’impôt (non défini)',
    );
    expect(t).not.toContain('Postes absents du dépôt');
  });

  it('NAVN : le bêta dit pourquoi il manque, avec ses deux nombres', () => {
    const t = texte(WaccBlock, 'NAVN');
    expect(t).toContain('Historique de cours trop court : 285 séances pour 378 demandées.');
    expect(t).toContain('Il manque au calcul : bêta');
    expect(t).toContain('Il manque au calcul : coût des fonds propres, dette comptable');
  });

  it('sans compte servi, la raison du bêta n’invente aucun nombre', () => {
    const p = copie('NAVN');
    p.data.cost_of_capital.beta.observations = null;
    expect(dcfView(p).costOfCapital.beta.reason).toBe('Historique de cours trop court.');
  });

  it('XOM : un poste vraiment absent du dépôt reste dit absent', () => {
    expect(texte(FreeCashFlowBlock, 'XOM')).toContain(
      'Postes absents du dépôt : résultat opérationnel (2025)',
    );
  });

  it('RKLB : le flux libre attend un taux d’impôt non défini, pas absent', () => {
    const t = texte(FreeCashFlowBlock, 'RKLB');
    expect(t).toContain('Il manque au calcul : taux d’impôt (2025, non défini)');
    expect(t).not.toContain('Postes absents du dépôt');
  });

  it.each(['RKLB', 'NAVN', 'XOM', 'EOG'])('%s : aucun code brut à l’écran', (symbole) => {
    const t = [WaccBlock, FreeCashFlowBlock, DcfDirectBlock].map((B) => texte(B, symbole)).join(' ');
    // Les phrases « Il manque » et « Postes absents » seulement : les formules
    // du back, rendues telles quelles ailleurs, portent des noms de champs.
    const v = dcfView(fixture[symbole]);
    const lignes = [v.costOfCapital.wacc, v.costOfCapital.costOfEquity, v.freeCashFlow, ...v.direct.scenarios]
      .flatMap((x) => [x.missing, x.missingTerms])
      .filter(Boolean);
    lignes.forEach((l) => expect(l).not.toMatch(/_|\[/));
    expect(/Il manque au calcul|Postes absents/.test(t)).toBe(symbole !== 'EOG');
  });

  it('un code inconnu reste écrit plutôt que passé sous silence', () => {
    const p = copie('RKLB');
    p.data.cost_of_capital.wacc.missing_inputs = ['terme_neuf'];
    expect(DCF_TERM_LABELS.terme_neuf).toBeUndefined();
    expect(dcfView(p).costOfCapital.wacc.missingTerms).toBe('terme_neuf');
  });
});
