// R13-3 : le bloc « Programme de vente d'actions au fil du marché » rendu sur
// la fixture de la VRAIE route (`scripts/fixtures/quality_atm_2026_11_23.json`).
// Le smoke tourne sans back et ne voit que l'état d'erreur ; ici on lit ce que
// l'écran écrit.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';

import AtmProgramBlock from '../src/components/quality/AtmProgramBlock';
import { qualityView } from '../src/utils/quality';
import {
  ATM_REASONS,
  COUNT_REASONS,
  EMPTY_LINE,
  LINE_LABELS,
  VISIBLE_FILINGS,
} from '../src/components/quality/atmLabels';

const dir = join(__dirname, '..', 'scripts', 'fixtures');
const FX = JSON.parse(readFileSync(join(dir, 'quality_atm_2026_11_23.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

afterEach(cleanup);

describe('Programme de vente au fil du marché, rendu sur la vraie route', () => {
  it('MSTR : deux lignes séparées, 31 puis 1, jamais un total', () => {
    render(<AtmProgramBlock view={qualityView(FX.MSTR)} />);
    const supp = screen.getByRole('region', { name: LINE_LABELS.prospectus_supplements });
    const reg = screen.getByRole('region', { name: LINE_LABELS.registrations });
    expect(within(supp).getByText('31')).toBeTruthy();
    expect(within(reg).getByText('1')).toBeTruthy();
    expect(screen.queryByText('32')).toBeNull();
  });

  it('MSTR : cinq dépôts d’abord, les 26 autres à la demande, chacun avec son lien', () => {
    render(<AtmProgramBlock view={qualityView(FX.MSTR)} />);
    const supp = screen.getByRole('region', { name: LINE_LABELS.prospectus_supplements });
    expect(within(supp).getAllByRole('link')).toHaveLength(VISIBLE_FILINGS);
    fireEvent.click(within(supp).getByRole('button', { name: /Afficher les 26 autres/ }));
    const links = within(supp).getAllByRole('link');
    expect(links).toHaveLength(31);
    expect(links[0].getAttribute('href')).toBe(FX.MSTR.atm_program.prospectus_supplements.filings[0].url);
  });

  it('EOG : deux zéros mesurés, dits comme tels', () => {
    render(<AtmProgramBlock view={qualityView(FX.EOG)} />);
    expect(screen.getAllByText(EMPTY_LINE)).toHaveLength(2);
    expect(screen.getAllByText('0')).toHaveLength(2);
  });

  it('recherche incomplète : jamais 0, la raison à la place du nombre', () => {
    const body = clone(FX.EOG);
    body.atm_program.search_complete = false;
    body.atm_program.prospectus_supplements.count = null;
    body.atm_program.prospectus_supplements.count_unavailable_reason = 'full_text_search_incomplete';
    render(<AtmProgramBlock view={qualityView(body)} />);
    const supp = screen.getByRole('region', { name: LINE_LABELS.prospectus_supplements });
    expect(within(supp).getByText(COUNT_REASONS.full_text_search_incomplete)).toBeTruthy();
    expect(within(supp).queryByText('0')).toBeNull();
    expect(within(supp).queryByText(EMPTY_LINE)).toBeNull();
  });

  it('AIXA.DE : la phrase du refus, aucune ligne', () => {
    render(<AtmProgramBlock view={qualityView(FX['AIXA.DE'])} />);
    expect(screen.getByText(ATM_REASONS.out_of_coverage)).toBeTruthy();
    expect(screen.queryByText(LINE_LABELS.registrations)).toBeNull();
  });

  it('serveur d’avant #504 : rien n’est rendu', () => {
    const body = clone(FX.MSTR);
    delete body.atm_program;
    delete body.atm_program_unavailable_reason;
    const { container } = render(<AtmProgramBlock view={qualityView(body)} />);
    expect(container.innerHTML).toBe('');
  });
});
