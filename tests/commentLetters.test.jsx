// R39-2 : le bloc « Lettres de commentaires de la SEC » rendu sur la fixture
// de la VRAIE route (`scripts/fixtures/comment_letters_2026_11_23.json`). Le
// smoke tourne sans back et ne voit que l'état d'erreur ; ici on lit ce que
// l'écran écrit. Le hook est remplacé pour servir le corps voulu.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const dir = join(__dirname, '..', 'scripts', 'fixtures');
const FX = JSON.parse(readFileSync(join(dir, 'comment_letters_2026_11_23.json'), 'utf8'));

let served = { data: undefined, isLoading: false, isError: false };
vi.mock('../src/hooks/useTickerCommentLetters', () => ({
  useTickerCommentLetters: () => served,
}));

const { default: CommentLettersBlock } = await import('../src/components/quality/CommentLettersBlock');
const { FAILED_REASON, FORM_LABELS, VISIBLE_LETTERS } = await import('../src/components/quality/commentLettersLabels');

const serve = (body, extra = {}) => {
  served = { data: body, isLoading: false, isError: false, ...extra };
};

afterEach(cleanup);

describe('Lettres de commentaires de la SEC, rendu sur la vraie route', () => {
  it('EOG : comptes servis, dernière ligne datée, huit lignes puis le reste à la demande', () => {
    serve(FX.EOG);
    render(<CommentLettersBlock symbol="EOG" />);
    expect(screen.getByText('8')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
    expect(screen.getByText('17')).toBeTruthy();
    expect(screen.getByText(/il y a 1515 jours/)).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(VISIBLE_LETTERS);
    fireEvent.click(screen.getByRole('button', { name: /Afficher les 9 autres/ }));
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(17);
    expect(links[0].getAttribute('href')).toBe(FX.EOG.data.letters[0].url);
    expect(screen.getAllByText(FORM_LABELS.UPLOAD).length).toBeGreaterThan(0);
    expect(screen.getByText(/Des pages plus anciennes de l’index n’ont pas été lues/)).toBeTruthy();
  });

  it('MPWR : « rien dans la fenêtre lue depuis le 15/01/2020 », jamais « rien à signaler »', () => {
    serve(FX.MPWR);
    const { container } = render(<CommentLettersBlock symbol="MPWR" />);
    expect(screen.getByText('Rien dans la fenêtre lue depuis le 15/01/2020.')).toBeTruthy();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(container.textContent).not.toMatch(/rien à signaler/i);
  });

  it('AIXA.DE : la phrase du serveur, aucune ligne', () => {
    const b = FX['AIXA.DE'];
    serve({ unavailable: true, detail: b.detail, symbol: b.symbol });
    render(<CommentLettersBlock symbol="AIXA.DE" />);
    expect(screen.getByText(b.detail)).toBeTruthy();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('panne : l’état d’erreur, jamais un bloc vide', () => {
    serve(undefined, { isError: true });
    const { container } = render(<CommentLettersBlock symbol="ZZZZQ" />);
    expect(screen.getByText(FAILED_REASON)).toBeTruthy();
    expect(container.textContent).not.toMatch(/Rien dans la fenêtre/);
  });
});
