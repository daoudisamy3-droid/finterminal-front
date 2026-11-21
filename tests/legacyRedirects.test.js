import { describe, it, expect } from 'vitest';
import { legacyToNew } from '../src/navigation/legacyRedirects.js';
import { resolveLocation } from '../src/navigation/manifest.js';

describe('legacyToNew — pages', () => {
  it.each([
    ['/', '/actions'],
    ['/portfolio', '/portefeuille/synthese'],
    // F2-b : l'Aperçu monte les indices que l'ancienne page ouvrait, en tête.
    ['/markets', '/marches/apercu'],
    ['/news', '/actualites/marche'],
    ['/monde', '/actions'],
  ])('%s → %s', (from, to) => {
    expect(legacyToNew(from)).toBe(to);
  });

  // Ces chemins sont déjà ceux des nouveaux onglets : la coquille les complète
  // par `defaultPath`, ce n'est pas une redirection d'ancienne adresse.
  it.each(['/screener', '/macro', '/fonds', '/exclusions', '/outils', '/macro/taux'])('%s → null', (p) => {
    expect(legacyToNew(p)).toBeNull();
  });

  it('requête et ancre ignorées', () => {
    expect(legacyToNew('/portfolio?onglet=taille#haut')).toBe('/portefeuille/synthese');
  });

  // F1-f-2 : le formulaire de saisie a quitté la Synthèse pour Transactions.
  // L'ancre qui l'ouvre mène donc là, et nulle part ailleurs.
  it('/portfolio#nouvelle → Transactions, où vit le formulaire', () => {
    expect(legacyToNew('/portfolio', '#nouvelle')).toBe('/portefeuille/transactions');
    expect(legacyToNew('/portfolio', '#haut')).toBe('/portefeuille/synthese');
    expect(legacyToNew('/markets', '#nouvelle')).toBe('/marches/apercu');
  });
});

describe('legacyToNew — onglets de la fiche', () => {
  it.each([
    ['overview', 'synthese'],
    ['halal', 'synthese'],
    ['prices', 'cours'],
    ['fundamentals', 'financiers/etats'],
    ['quality', 'financiers/qualite'],
    ['valuation', 'valorisation/multiples'],
    ['risk', 'risque/mesures'],
    ['analysts', 'analystes/consensus'],
    ['smart-money', 'detention/inities'],
    ['governance', 'detention/gouvernance'],
    ['calendar', 'evenements/calendrier'],
    ['news', 'evenements/actualites'],
  ])('/ticker/RIO/%s → /actions/RIO/%s', (old, target) => {
    expect(legacyToNew(`/ticker/RIO/${old}`)).toBe(`/actions/RIO/${target}`);
  });

  it('fiche nue → synthèse', () => {
    expect(legacyToNew('/ticker/RIO')).toBe('/actions/RIO/synthese');
  });

  it('le symbole est repris tel quel, suffixe compris', () => {
    expect(legacyToNew('/ticker/aixa.de/smart-money')).toBe('/actions/aixa.de/detention/inities');
  });

  it.each(['/ticker/RIO/inexistant', '/ticker', '/ticker/RIO/overview/x', '/foo'])('%s → null', (p) => {
    expect(legacyToNew(p)).toBeNull();
  });
});

describe('aucune adresse morte', () => {
  it.each([
    '/', '/portfolio', '/markets', '/news', '/monde', '/ticker/RIO',
    ...['overview', 'halal', 'prices', 'fundamentals', 'quality', 'valuation', 'risk', 'analysts',
      'smart-money', 'governance', 'calendar', 'news'].map((t) => `/ticker/RIO/${t}`),
  ])('%s mène à un emplacement du manifeste', (p) => {
    expect(resolveLocation(legacyToNew(p))).not.toBeNull();
  });
});
