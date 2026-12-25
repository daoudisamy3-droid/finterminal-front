// D244 étape 2 — l'accès propriétaire côté front.
//
// Trois couches testées séparément, parce qu'elles peuvent casser
// séparément : le magasin de jeton, les deux intercepteurs d'`api.js`
// (montés sur un adaptateur axios factice, aucun réseau), et la lecture pure
// de `/health`.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import {
  CLE_STOCKAGE,
  EN_TETE_PROPRIETAIRE,
  _reinitialiser,
  abonner,
  effacerJeton,
  estConnecte,
  lireEcheance,
  lireJeton,
  poserJeton,
} from '../src/lib/ownerSession';
import {
  apiClient,
  connecterProprietaire,
  deconnecterProprietaire,
} from '../src/lib/api';
import { accesProprietaireView, etatEnAccent } from '../src/utils/ownerAccess';
import { ETAT_LABELS, REFUS_LABELS, TITRES } from '../src/components/shell/ownerAccessLabels';
import OwnerAccessControl from '../src/components/shell/OwnerAccessControl';

beforeEach(() => {
  _reinitialiser();
});

afterEach(() => {
  cleanup();
  _reinitialiser();
});

describe('le magasin de jeton', () => {
  it('rend null quand rien n’a été posé', () => {
    expect(lireJeton()).toBe(null);
    expect(estConnecte()).toBe(false);
  });

  it('garde le jeton et son échéance, en secondes servies', () => {
    const avant = Date.now();
    expect(poserJeton('abc.def', 3600)).toBe(true);
    expect(lireJeton()).toBe('abc.def');
    expect(estConnecte()).toBe(true);
    const echeance = lireEcheance();
    expect(echeance).toBeGreaterThanOrEqual(avant + 3600 * 1000 - 50);
    expect(echeance).toBeLessThanOrEqual(Date.now() + 3600 * 1000 + 50);
  });

  it('n’invente AUCUNE échéance quand le back n’en sert pas', () => {
    poserJeton('abc.def', undefined);
    expect(lireJeton()).toBe('abc.def');
    expect(lireEcheance()).toBe(null);
  });

  it('traite un jeton échu comme absent, et l’efface', () => {
    poserJeton('abc.def', 3600);
    // On remplace l'entrée par une échéance passée, comme le ferait le temps.
    const brut = JSON.parse(window.sessionStorage.getItem(CLE_STOCKAGE));
    window.sessionStorage.setItem(
      CLE_STOCKAGE,
      JSON.stringify({ ...brut, expiresAt: Date.now() - 1000 })
    );
    expect(lireJeton()).toBe(null);
    expect(window.sessionStorage.getItem(CLE_STOCKAGE)).toBe(null);
  });

  it('refuse un jeton vide ou non textuel plutôt que de le garder', () => {
    expect(poserJeton('', 3600)).toBe(false);
    expect(poserJeton(null, 3600)).toBe(false);
    expect(poserJeton(42, 3600)).toBe(false);
    expect(lireJeton()).toBe(null);
  });

  it('nettoie une entrée illisible au lieu de la relire sans fin', () => {
    window.sessionStorage.setItem(CLE_STOCKAGE, 'pas du JSON');
    expect(lireJeton()).toBe(null);
    expect(window.sessionStorage.getItem(CLE_STOCKAGE)).toBe(null);
  });

  it('prévient ses abonnés à la pose et à l’effacement, pas deux fois', () => {
    const vu = vi.fn();
    const stop = abonner(vu);
    poserJeton('abc', 60);
    expect(vu).toHaveBeenCalledTimes(1);
    effacerJeton();
    expect(vu).toHaveBeenCalledTimes(2);
    effacerJeton(); // rien à effacer : aucun avis de plus
    expect(vu).toHaveBeenCalledTimes(2);
    stop();
    poserJeton('def', 60);
    expect(vu).toHaveBeenCalledTimes(2);
  });

  it('ne jette pas quand le stockage refuse l’écriture, et garde en mémoire', () => {
    const vrai = window.sessionStorage.setItem;
    window.sessionStorage.setItem = () => {
      throw new Error('refusé');
    };
    try {
      expect(poserJeton('abc', 60)).toBe(true);
      expect(lireJeton()).toBe('abc');
    } finally {
      window.sessionStorage.setItem = vrai;
    }
  });
});

// Un adaptateur axios factice : les intercepteurs tournent pour de vrai, le
// réseau n'est jamais touché.
function monterAdaptateur(reponse) {
  const vues = [];
  const precedent = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async (config) => {
    vues.push(config);
    const r = typeof reponse === 'function' ? reponse(config) : reponse;
    const enveloppe = {
      data: r.data ?? {},
      status: r.status ?? 200,
      statusText: '',
      headers: {},
      config,
    };
    if (enveloppe.status >= 400) {
      const erreur = new Error(`HTTP ${enveloppe.status}`);
      erreur.response = enveloppe;
      erreur.config = config;
      throw erreur;
    }
    return enveloppe;
  };
  return { vues, restaurer: () => { apiClient.defaults.adapter = precedent; } };
}

describe('les deux intercepteurs', () => {
  it('n’envoie AUCUN en-tête propriétaire quand aucun jeton n’est détenu', async () => {
    const { vues, restaurer } = monterAdaptateur({ status: 200, data: {} });
    try {
      await apiClient.get('/api/v1/health');
      expect(vues).toHaveLength(1);
      expect(vues[0].headers[EN_TETE_PROPRIETAIRE]).toBeUndefined();
    } finally {
      restaurer();
    }
  });

  it('joint l’en-tête à CHAQUE appel dès qu’un jeton est détenu', async () => {
    poserJeton('jeton.signé', 3600);
    const { vues, restaurer } = monterAdaptateur({ status: 200, data: {} });
    try {
      await apiClient.get('/api/v1/health');
      await apiClient.get('/api/v1/ticker/RIO/quote');
      expect(vues.map((c) => c.headers[EN_TETE_PROPRIETAIRE])).toEqual([
        'jeton.signé',
        'jeton.signé',
      ]);
    } finally {
      restaurer();
    }
  });

  it('efface le jeton sur un 401, et relaie quand même l’erreur', async () => {
    poserJeton('jeton.signé', 3600);
    const { restaurer } = monterAdaptateur({ status: 401, data: { detail: 'non' } });
    try {
      await expect(apiClient.get('/api/v1/portfolio/summary')).rejects.toBeTruthy();
      expect(lireJeton()).toBe(null);
    } finally {
      restaurer();
    }
  });

  it('n’efface RIEN sur un 403, un 429 ou un 503 — ce ne sont pas des refus d’identifiant', async () => {
    for (const statut of [403, 429, 500, 503]) {
      poserJeton('jeton.signé', 3600);
      const { restaurer } = monterAdaptateur({ status: statut, data: {} });
      try {
        await expect(apiClient.get('/api/v1/portfolio/summary')).rejects.toBeTruthy();
        expect(lireJeton()).toBe('jeton.signé');
      } finally {
        restaurer();
        _reinitialiser();
      }
    }
  });
});

describe('connecterProprietaire', () => {
  it('garde le jeton servi et rend son échéance', async () => {
    const { vues, restaurer } = monterAdaptateur({
      status: 200,
      data: { status: 'ok', token: 'jeton.signé', expires_in: 2592000, header: EN_TETE_PROPRIETAIRE },
    });
    try {
      const issue = await connecterProprietaire('secret');
      expect(issue).toEqual({ ok: true, expiresIn: 2592000 });
      expect(lireJeton()).toBe('jeton.signé');
      // Le mot de passe part dans le CORPS, jamais dans l'URL.
      expect(vues[0].url).toBe('/api/v1/auth/login');
      expect(vues[0].url).not.toContain('secret');
      expect(JSON.parse(vues[0].data)).toEqual({ password: 'secret' });
    } finally {
      restaurer();
    }
  });

  it('rend un refus NOMMÉ par statut, sans jeton gardé', async () => {
    const cas = [
      [401, 'mot_de_passe'],
      [429, 'trop_de_tentatives'],
      [503, 'non_configure'],
    ];
    for (const [statut, attendu] of cas) {
      const { restaurer } = monterAdaptateur({ status: statut, data: { detail: 'phrase du back' } });
      try {
        const issue = await connecterProprietaire('secret');
        expect(issue.ok).toBe(false);
        expect(issue.refus).toBe(attendu);
        expect(issue.detail).toBe('phrase du back');
        expect(lireJeton()).toBe(null);
      } finally {
        restaurer();
      }
    }
  });

  it('ne garde rien quand le back accepte sans servir de jeton', async () => {
    const { restaurer } = monterAdaptateur({ status: 200, data: { status: 'ok' } });
    try {
      const issue = await connecterProprietaire('secret');
      expect(issue).toEqual({ ok: false, refus: 'jeton_absent', detail: null });
      expect(lireJeton()).toBe(null);
    } finally {
      restaurer();
    }
  });

  it('laisse remonter tout autre statut en exception', async () => {
    const { restaurer } = monterAdaptateur({ status: 500, data: {} });
    try {
      await expect(connecterProprietaire('secret')).rejects.toBeTruthy();
    } finally {
      restaurer();
    }
  });
});

describe('deconnecterProprietaire', () => {
  it('efface le jeton même quand l’appel au back échoue', async () => {
    poserJeton('jeton.signé', 3600);
    const { restaurer } = monterAdaptateur({ status: 503, data: {} });
    try {
      await deconnecterProprietaire();
      expect(lireJeton()).toBe(null);
    } finally {
      restaurer();
    }
  });
});

describe('la lecture de /health', () => {
  const sante = (access_control) => ({ data: { status: 'ok', access_control }, error: null, isPending: false });

  it('ne dit ni ouvert ni fermé quand le back est injoignable', () => {
    const v = accesProprietaireView({ data: undefined, error: new Error('x'), isPending: false }, true);
    expect(v.etat).toBe('injoignable');
    expect(v.peutAgir).toBe(false);
  });

  it('attend la réponse plutôt que de conclure', () => {
    expect(accesProprietaireView({ data: undefined, error: null, isPending: true }).etat).toBe('non_lu');
  });

  it('TRI-ÉTAT : un bloc sans les deux champs est une version de back, pas un « non »', () => {
    expect(accesProprietaireView(sante({ configured: true, request_authenticated: false })).etat).toBe('bloc_absent');
    expect(accesProprietaireView(sante(undefined)).etat).toBe('bloc_absent');
    expect(accesProprietaireView(sante({ owner_configured: 'oui' })).etat).toBe('bloc_absent');
  });

  it('dit OUVERT quand le back n’a aucun identifiant posé', () => {
    const v = accesProprietaireView(sante({ owner_configured: false, owner_authenticated: false }));
    expect(v.etat).toBe('non_configure');
    expect(TITRES.non_configure).toContain('portefeuille');
  });

  it('dit FERMÉ quand un identifiant est posé et que cet onglet n’en porte pas', () => {
    const v = accesProprietaireView(sante({ owner_configured: true, owner_authenticated: false }), false);
    expect(v.etat).toBe('verrouille');
    expect(v.jetonRefuse).toBe(false);
  });

  it('nomme le jeton REFUSÉ : détenu localement, non reconnu par le back', () => {
    const v = accesProprietaireView(sante({ owner_configured: true, owner_authenticated: false }), true);
    expect(v.etat).toBe('verrouille');
    expect(v.jetonRefuse).toBe(true);
  });

  it('dit OK sur l’avis du BACK, pas sur la seule présence d’un jeton local', () => {
    expect(accesProprietaireView(sante({ owner_configured: true, owner_authenticated: true }), false).etat).toBe('ouvert');
    expect(accesProprietaireView(sante({ owner_configured: true, owner_authenticated: false }), true).etat).toBe('verrouille');
  });

  it('n’emploie l’accent que pour les états à signaler, jamais pour « ouvert »', () => {
    expect(etatEnAccent('ouvert')).toBe(false);
    expect(etatEnAccent('non_lu')).toBe(false);
    expect(etatEnAccent('injoignable')).toBe(false);
    expect(etatEnAccent('verrouille')).toBe(true);
    expect(etatEnAccent('non_configure')).toBe(true);
  });

  it('a un libellé pour chaque état rendu par la lecture', () => {
    const etats = ['non_lu', 'injoignable', 'bloc_absent', 'non_configure', 'verrouille', 'ouvert'];
    for (const e of etats) expect(typeof ETAT_LABELS[e]).toBe('string');
  });

  it('a une phrase pour chaque refus de connexion', () => {
    for (const r of ['mot_de_passe', 'trop_de_tentatives', 'non_configure', 'jeton_absent']) {
      expect(typeof REFUS_LABELS[r]).toBe('string');
    }
  });
});

function monter(ui) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('le voyant de la barre d’état', () => {
  it('ouvre un champ de mot de passe, de type password, et rien avant le clic', async () => {
    const { restaurer } = monterAdaptateur({
      status: 200,
      data: { status: 'ok', access_control: { owner_configured: true, owner_authenticated: false } },
    });
    try {
      monter(<OwnerAccessControl />);
      await waitFor(() => expect(screen.getByTestId('acces-proprietaire-voyant')).toHaveTextContent('ACCÈS FERMÉ'));
      expect(screen.queryByTestId('acces-proprietaire-panneau')).toBe(null);
      fireEvent.click(screen.getByTestId('acces-proprietaire-voyant'));
      const champ = screen.getByTestId('acces-proprietaire-mdp');
      expect(champ.getAttribute('type')).toBe('password');
    } finally {
      restaurer();
    }
  });

  it('affiche « ACCÈS OUVERT » quand le back n’a pas d’identifiant posé', async () => {
    const { restaurer } = monterAdaptateur({
      status: 200,
      data: { status: 'ok', access_control: { owner_configured: false, owner_authenticated: false } },
    });
    try {
      monter(<OwnerAccessControl />);
      await waitFor(() => expect(screen.getByTestId('acces-proprietaire-voyant')).toHaveTextContent('ACCÈS OUVERT'));
    } finally {
      restaurer();
    }
  });
});
