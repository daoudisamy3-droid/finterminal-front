// R43-2 : le bloc « Résultats des votes en assemblée » de l'onglet
// Gouvernance, rendu sur la fixture de la VRAIE route
// (`scripts/fixtures/governance_votes_2026_11_24.json`) passée par le vrai
// normaliseur `extractGovernance`. Le smoke tourne sans back et ne voit que
// l'état d'erreur ; ici on lit ce que l'écran écrit.
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, within } from '@testing-library/react';
import MeetingVotesBlock from '../src/components/governance/MeetingVotesBlock';
import { extractGovernance } from '../src/utils/tickerData';
import { formatNumber } from '../src/utils/format';
import {
  GROUP_NONE,
  LABEL_FROM_TEXT,
  LABEL_NULL,
  REASON_TEXT,
  TABLES_ONLY,
} from '../src/components/governance/meetingVotesLabels';

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'governance_votes_2026_11_24.json'), 'utf8')
);
const clone = (o) => JSON.parse(JSON.stringify(o));
const votes = (body) => extractGovernance(body).meetingVotes;

afterEach(cleanup);

describe('Votes en assemblée, rendu sur la vraie route', () => {
  it('EOG : onze lignes, voix publiées, pourcentage publié, deux libellés repris du texte', () => {
    const { container } = render(<MeetingVotesBlock votes={votes(FX.EOG)} />);
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(12); // en-tête + 11
    expect(within(rows[1]).getByText('John D. Chandler')).toBeTruthy();
    // fr-FR sépare les milliers par une espace fine insécable, que le
    // comparateur de texte de Testing Library ne retrouve pas : on lit le texte.
    expect(rows[1].textContent).toContain(formatNumber(463782715, 0));
    expect(within(rows[1]).getByText('99,42 %')).toBeTruthy();
    // Colonne « Refus » absente de tous les tableaux d'EOG : pas de colonne.
    expect(within(rows[0]).queryByText('Refus')).toBeNull();
    expect(screen.getAllByText(LABEL_FROM_TEXT)).toHaveLength(2);
    expect(screen.getByText('11 résultat(s) lu(s)')).toBeTruthy();
    expect(screen.getByText(TABLES_ONLY)).toBeTruthy();
    expect(screen.getByText(/déposé le 21\/05\/2026/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/\+\d/);
  });

  it('TMDX : trois résolutions non nommées, jamais un libellé inventé', () => {
    render(<MeetingVotesBlock votes={votes(FX.TMDX)} />);
    expect(screen.getAllByText(LABEL_NULL)).toHaveLength(3);
  });

  it('ARDX : refus et contre en colonnes, vote de fréquence à part', () => {
    render(<MeetingVotesBlock votes={votes(FX.ARDX)} />);
    const [main, freq] = screen.getAllByRole('table');
    expect(within(main).getByText('Refus')).toBeTruthy();
    expect(within(main).getByText('Contre')).toBeTruthy();
    expect(freq.textContent).toContain(formatNumber(141539889, 0));
    expect(within(freq).getByText('3 ans')).toBeTruthy();
  });

  it('scrutin disputé (dérivé de PSX) : listes en en-têtes, la suite hors des listes', () => {
    const b = clone(FX.PSX);
    b.data.meeting_votes.results.forEach((r, i) => { if (i < 2) r.group = "Company's Nominees"; else if (i < 4) r.group = "Elliott's Nominees"; });
    render(<MeetingVotesBlock votes={votes(b)} />);
    expect(screen.getByText("Liste : Company's Nominees")).toBeTruthy();
    expect(screen.getByText("Liste : Elliott's Nominees")).toBeTruthy();
    expect(screen.getByText(GROUP_NONE)).toBeTruthy();
  });

  it('NVO : aucun 8-K, une phrase, aucun tableau', () => {
    render(<MeetingVotesBlock votes={votes(FX.NVO)} />);
    expect(screen.getByText(REASON_TEXT.no_8k_filed)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('raison inconnue : son code tel quel', () => {
    const b = clone(FX.EOG);
    Object.assign(b.data, { meeting_votes: null, meeting_votes_unavailable_reason: 'RAISON_FUTURE' });
    render(<MeetingVotesBlock votes={votes(b)} />);
    expect(screen.getByText('RAISON_FUTURE')).toBeTruthy();
  });

  it('corps d’avant #530 : rien n’est rendu', () => {
    const b = clone(FX.EOG);
    delete b.data.meeting_votes;
    delete b.data.meeting_votes_unavailable_reason;
    const { container } = render(<MeetingVotesBlock votes={votes(b)} />);
    expect(container.textContent).toBe('');
  });
});
