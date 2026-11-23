import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Panel from '../src/components/panel/Panel';

// Porté du labo (lot 3, vague 1, tâche 3). `@testing-library/user-event`
// n'est pas une dépendance de ce dépôt : les gestes passent par `fireEvent`.

function setup(props = {}) {
  return render(
    <Panel title="Risque" source="Yahoo" {...props}>
      <p>contenu-enfant</p>
      <input aria-label="saisie" />
    </Panel>,
  );
}

const agrandir = (titre = 'Risque') => screen.getByRole('button', { name: `Agrandir « ${titre} »` });

describe('Panel', () => {
  it('rend le titre en h2 et la source', () => {
    setup();
    expect(screen.getByRole('heading', { level: 2, name: 'Risque' })).toBeTruthy();
    expect(screen.getByText('Yahoo')).toBeTruthy();
  });

  it('agrandit dans un dialogue nommé, un seul exemplaire des enfants', async () => {
    setup();
    fireEvent.click(agrandir());
    const dlg = await screen.findByRole('dialog', { name: 'Risque' });
    expect(dlg.textContent).toContain('contenu-enfant');
    expect(screen.getAllByText('contenu-enfant')).toHaveLength(1);
    expect(screen.getByText('Affiché en grand')).toBeTruthy();
  });

  it('Échap referme, enfants en place, focus sur le bouton Agrandir', async () => {
    setup();
    const btn = agrandir();
    btn.focus();
    fireEvent.click(btn);
    const dlg = await screen.findByRole('dialog');
    await act(async () => {
      fireEvent.keyDown(dlg, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getAllByText('contenu-enfant')).toHaveLength(1);
    expect(screen.queryByText('Affiché en grand')).toBeNull();
    // Radix rend le focus au déclencheur dans un `setTimeout(0)` au démontage.
    await waitFor(() => expect(document.activeElement).toBe(btn));
  });

  it('expandable=false : aucun bouton', () => {
    setup({ expandable: false });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('f depuis le bouton agrandit ; f dans un champ de saisie non', async () => {
    setup();
    fireEvent.keyDown(screen.getByLabelText('saisie'), { key: 'f' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(agrandir(), { key: 'f' });
    expect(await screen.findByRole('dialog', { name: 'Risque' })).toBeTruthy();
  });

  it('Ctrl+F ne capture pas la recherche du navigateur', () => {
    setup();
    fireEvent.keyDown(agrandir(), { key: 'f', ctrlKey: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('enfants en fonction : reçoivent expanded faux en place, vrai agrandis', async () => {
    render(<Panel title="Cours">{({ expanded }) => <p>{expanded ? 'grand' : 'petit'}</p>}</Panel>);
    expect(screen.getByText('petit')).toBeTruthy();
    fireEvent.click(agrandir('Cours'));
    const dlg = await screen.findByRole('dialog', { name: 'Cours' });
    expect(dlg.textContent).toContain('grand');
    expect(screen.queryByText('petit')).toBeNull();
  });
});

describe('Panel : actions', () => {
  it('agrandi, les actions ne sont montées qu’une fois (dans le dialogue)', async () => {
    setup({ actions: <button type="button">Action-test</button> });
    expect(screen.getAllByRole('button', { name: 'Action-test' })).toHaveLength(1);
    fireEvent.click(agrandir());
    const dlg = await screen.findByRole('dialog', { name: 'Risque' });
    expect(screen.getAllByRole('button', { name: 'Action-test' })).toHaveLength(1);
    expect(dlg.textContent).toContain('Action-test');
  });

  it('le cadre agrandi a un contour et utilise les jetons d’overlay et d’ombre', async () => {
    setup();
    fireEvent.click(agrandir());
    const dlg = await screen.findByRole('dialog', { name: 'Risque' });
    expect(dlg.className).toContain('border-border');
    expect(dlg.className).toContain('shadow-elev');
    expect(document.querySelector('.bg-overlay')).not.toBeNull();
  });

  it('Panel imbriqué agrandi : f dans son dialogue n’ouvre pas le parent', async () => {
    render(
      <Panel title="Parent">
        <Panel title="Enfant">
          <button type="button">dans-enfant</button>
        </Panel>
      </Panel>,
    );
    fireEvent.click(agrandir('Enfant'));
    const dlg = await screen.findByRole('dialog', { name: 'Enfant' });
    // f depuis un élément du dialogue (portail) : React remonte l'événement
    // jusqu'au Panel parent, qui ne doit pas s'ouvrir.
    fireEvent.keyDown(screen.getByRole('button', { name: 'dans-enfant' }), { key: 'f' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByRole('dialog', { name: 'Parent' })).toBeNull();
    expect(dlg).toBeInTheDocument();
  });
});
