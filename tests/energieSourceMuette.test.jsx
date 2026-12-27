import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// LA SOURCE MUETTE NE DOIT PAS EMPORTER LA PAGE.
//
// Mesure du 2026-12-27 : `GET /macro/energie/petrole` sert en production
// `{source: "none", data: null, unavailable_reason: "eia_unreachable"}`. Ce 200
// est une ABSENCE, pas une panne de la page — et pourtant `/macro/energie-matieres`
// rendait la frontière d'erreur depuis le 2026-12-20, sur douze PR front d'affilee,
// avec la phrase « Une nouvelle version de FinTerminal est peut-etre sortie »,
// qui ne nomme pas la cause.
//
// Le defaut est dans la GARDE, pas dans `SectionShell` : celui-ci branche bien sur
// `view.state === 'empty'` et rendrait `DataUnavailable`. Mais `{view && (<div>
// {view.blocks.map(...)}</div>)}` evalue `view.blocks.map` AU MOMENT OU la section
// construit ses enfants, avant que `SectionShell` ne decide de les afficher. Et
// `petroleumView(null)` rend `{state: 'empty'}`, un objet VRAI sans clé `blocks`.
//
// `GeopoliticalSection` et `ChokepointsSection` gardent, elles, sur
// `view?.state === 'ready'` : l'ETAT, jamais la veracite de l'objet. C'est le
// modele, et ces deux tests l'imposent aux deux sections energie.
//
// La CI ne pouvait pas le voir : son smoke tourne SANS back joignable, donc la
// requete echoue, `query.data` est absent, la vue vaut `null` et la garde retient.
// Il faut un 200 avec `data: null` pour que la garde cede — c'est-a-dire la
// production.

const PETROLE_MUET = { source: 'none', data: null, unavailable_reason: 'eia_unreachable' };
const GAZ_MUET = { source: 'none', data: null, unavailable_reason: 'eia_unreachable' };

const petrole = vi.fn();
const gaz = vi.fn();

vi.mock('../src/hooks/useEnergy', () => ({
  useEnergyPetroleum: (...a) => petrole(...a),
  useEnergyGasStorage: (...a) => gaz(...a),
}));

import PetroleumSection from '../src/components/macro/PetroleumSection';
import GasStorageSection from '../src/components/macro/GasStorageSection';
import { gasStorageView, petroleumView } from '../src/utils/energy';

const servi = (data) => ({ data, isLoading: false, isError: false });

describe('une source energie muette ne casse pas la page', () => {
  it('le petrole servi a 200 avec data null rend sa raison, pas la frontiere d erreur', () => {
    petrole.mockReturnValue(servi(PETROLE_MUET));
    render(<PetroleumSection id="petrole" title="Petrole" visible />);
    expect(screen.getByText(/Aucun tableau servi par le rapport pétrolier/i)).toBeInTheDocument();
  });

  it('le gaz servi a 200 avec data null rend sa raison, pas la frontiere d erreur', () => {
    gaz.mockReturnValue(servi(GAZ_MUET));
    render(<GasStorageSection id="gaz" title="Gaz" visible />);
    expect(screen.getByText(/Aucune région servie par le rapport gazier/i)).toBeInTheDocument();
  });

  it('les deux vues rendent bien un etat vide SANS forme : c est la garde qui doit trancher', () => {
    // On epingle la cause, pas seulement le symptome. Ces deux objets sont VRAIS
    // et n'ont ni `blocks` ni `groups` : toute garde sur la veracite de l'objet
    // leve. Si un jour une vue se met a porter ses tableaux vides, ce test le dit.
    expect(petroleumView(PETROLE_MUET)).toEqual({ state: 'empty' });
    expect(gasStorageView(GAZ_MUET)).toEqual({ state: 'empty' });
  });

  it('aucune section energie ne garde sur la veracite de l objet', async () => {
    // La garde doit nommer l'etat, comme le font GeopoliticalSection et
    // ChokepointsSection, et comme `SectionShell` lui-meme le fait.
    const fs = await import('node:fs/promises');
    for (const f of ['PetroleumSection', 'GasStorageSection']) {
      const src = await fs.readFile(`src/components/macro/${f}.jsx`, 'utf8');
      expect(src, `${f} garde sur la veracite de l objet`).not.toMatch(/\{view && \(/);
      expect(src, `${f} ne nomme pas l etat servi`).toMatch(/view\?\.state === 'ok'/);
    }
  });
});
