// R12-2 : le bloc « Auditeur et contrôle interne » rendu sur la fixture de la
// VRAIE route (`scripts/fixtures/quality_auditor_2026_11_23.json`) et sur les
// blocs de production lus au MCP. Le smoke tourne sans back et ne voit que
// l'état d'erreur ; ici on lit ce que l'écran écrit.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup } from '@testing-library/react';

import AuditorBlock from '../src/components/quality/AuditorBlock';
import { qualityView } from '../src/utils/quality';
import { AUDITOR_REASONS, ICFR_FALSE, ICFR_TRUE } from '../src/components/quality/auditorLabels';

const dir = join(__dirname, '..', 'scripts', 'fixtures');
const FX = JSON.parse(readFileSync(join(dir, 'quality_auditor_2026_11_23.json'), 'utf8'));
const PROD = JSON.parse(readFileSync(join(dir, 'quality_auditor_prod_2026_11_23.json'), 'utf8'));
const withProd = (sym) => ({ ...FX.EOG, auditor: PROD[sym].auditor, auditor_unavailable_reason: PROD[sym].auditor_unavailable_reason });

afterEach(cleanup);

describe('Auditeur et contrôle interne, rendu sur la vraie route', () => {
  it('RIO (production) : les deux cabinets KPMG, chacun avec son identifiant', () => {
    render(<AuditorBlock view={qualityView(withProd('RIO'))} />);
    expect(screen.getByText('KPMG LLP')).toBeTruthy();
    expect(screen.getByText('KPMG')).toBeTruthy();
    expect(screen.getByText('1118')).toBeTruthy();
    expect(screen.getByText('1020')).toBeTruthy();
    expect(screen.getByText('Perth, Australia')).toBeTruthy();
    expect(screen.getByText(/plusieurs auditeurs/)).toBeTruthy();
  });

  it('EOG : un cabinet, attestation vraie, lien vers le dépôt', () => {
    render(<AuditorBlock view={qualityView(FX.EOG)} />);
    expect(screen.getByText('DELOITTE & TOUCHE LLP')).toBeTruthy();
    expect(screen.getByText(ICFR_TRUE)).toBeTruthy();
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe(FX.EOG.auditor.report.edgar_url);
  });

  it('DMRC : « non » déposé n’est pas une absence', () => {
    render(<AuditorBlock view={qualityView(FX.DMRC)} />);
    expect(screen.getByText(ICFR_FALSE)).toBeTruthy();
    expect(screen.getByText(/CIK qui l’a déposé/)).toBeTruthy();
  });

  it('AIXA.DE : la phrase du refus, aucun champ', () => {
    render(<AuditorBlock view={qualityView(FX['AIXA.DE'])} />);
    expect(screen.getByText(AUDITOR_REASONS.out_of_coverage)).toBeTruthy();
    expect(screen.queryByText('Cabinet')).toBeNull();
  });

  it('serveur d’avant #500 : rien n’est rendu', () => {
    const body = { ...FX.EOG };
    delete body.auditor;
    delete body.auditor_unavailable_reason;
    const { container } = render(<AuditorBlock view={qualityView(body)} />);
    expect(container.innerHTML).toBe('');
  });
});
