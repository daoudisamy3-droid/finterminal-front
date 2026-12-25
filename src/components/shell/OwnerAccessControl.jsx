import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { connecterProprietaire, deconnecterProprietaire } from '../../lib/api';
import { abonner, lireJeton } from '../../lib/ownerSession';
import { healthFailureReason, useHealth } from '../../hooks/useHealth';
import { accesProprietaireView, etatEnAccent } from '../../utils/ownerAccess';
import { ETAT_LABELS, REFUS_LABELS, TITRES } from './ownerAccessLabels';

/**
 * Accès propriétaire dans la barre d'état (D244, étape 2).
 *
 * Un voyant, et un panneau de saisie qui ne s'ouvre qu'au clic. Il lit la MÊME
 * requête `/api/v1/health` que les deux voyants voisins — aucune requête de
 * plus — et ne porte aucune liste de routes personnelles : c'est le back qui
 * décide ce qui est personnel, le front se contente d'envoyer l'en-tête.
 *
 * Ce que l'écran ne fait jamais : afficher le mot de passe, le garder, le
 * mettre dans une URL, ni annoncer « connecté » sur la seule foi du jeton
 * local. `owner_authenticated` est servi par le back, et c'est lui qui tranche.
 */
export default function OwnerAccessControl() {
  const sante = useHealth();
  const queryClient = useQueryClient();
  const jeton = useSyncExternalStore(abonner, lireJeton, () => null);
  const vue = accesProprietaireView(sante, jeton !== null);

  const [ouvert, setOuvert] = useState(false);
  const [motDePasse, setMotDePasse] = useState('');
  const [refus, setRefus] = useState(null);
  const [enCours, setEnCours] = useState(false);
  const champ = useRef(null);

  const rafraichir = useCallback(() => {
    // Le voyant relit l'avis du back plutôt que de se fier à l'état local.
    queryClient.invalidateQueries({ queryKey: ['service', 'health'] });
  }, [queryClient]);

  const soumettre = useCallback(
    async (evenement) => {
      evenement.preventDefault();
      if (enCours || motDePasse === '') return;
      setEnCours(true);
      setRefus(null);
      try {
        const issue = await connecterProprietaire(motDePasse);
        if (issue.ok) {
          setMotDePasse('');
          setOuvert(false);
        } else {
          setRefus(issue);
        }
      } catch (erreur) {
        // Une panne n'est pas un refus : on relaie la raison sans en nommer
        // une que le navigateur ne donne pas.
        setRefus({ refus: 'panne', detail: healthFailureReason(erreur) });
      } finally {
        setEnCours(false);
        rafraichir();
      }
    },
    [enCours, motDePasse, rafraichir]
  );

  const deconnecter = useCallback(async () => {
    setEnCours(true);
    try {
      await deconnecterProprietaire();
    } finally {
      setEnCours(false);
      setOuvert(false);
      setRefus(null);
      rafraichir();
    }
  }, [rafraichir]);

  const texte = ETAT_LABELS[vue.etat] ?? null;
  if (texte === null) return null; // un état inconnu ne rend rien

  let titre = TITRES[vue.etat] ?? null;
  if (vue.etat === 'injoignable') titre = healthFailureReason(sante.error) ?? 'Back injoignable';
  if (vue.jetonRefuse) titre = 'Cet onglet porte un jeton que le back a refusé.';

  return (
    <span className="relative inline-flex items-center" data-testid="acces-proprietaire">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        className={`inline-flex items-center gap-1.5 uppercase tracking-[0.08em] hover:text-text-primary ${
          etatEnAccent(vue.etat) ? 'text-accent' : ''
        }`}
        title={titre ?? undefined}
        aria-expanded={ouvert}
        data-testid="acces-proprietaire-voyant"
      >
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${
            vue.etat === 'ouvert' ? 'bg-semantic-positive' : 'bg-text-disabled'
          }`}
        />
        <span>{texte}</span>
      </button>

      {ouvert ? (
        <div
          className="absolute right-0 top-full z-50 mt-1 w-80 rounded-card border border-border bg-bg-card p-3 text-xxs normal-case tracking-normal text-text-secondary shadow-lg"
          data-testid="acces-proprietaire-panneau"
        >
          {titre ? <p className="mb-2 leading-snug">{titre}</p> : null}

          {vue.etat === 'ouvert' ? (
            <button
              type="button"
              onClick={deconnecter}
              disabled={enCours}
              className="rounded border border-border px-2 py-1 uppercase tracking-[0.08em] hover:text-text-primary disabled:opacity-50"
              data-testid="acces-proprietaire-deconnexion"
            >
              Se déconnecter
            </button>
          ) : (
            <form onSubmit={soumettre}>
              <label className="block" htmlFor="acces-proprietaire-mdp">
                Mot de passe du propriétaire
              </label>
              <input
                id="acces-proprietaire-mdp"
                ref={champ}
                type="password"
                autoComplete="current-password"
                value={motDePasse}
                onChange={(e) => setMotDePasse(e.target.value)}
                className="mt-1 w-full rounded border border-border bg-bg px-2 py-1 font-mono text-text-primary"
                data-testid="acces-proprietaire-mdp"
              />
              <button
                type="submit"
                disabled={enCours || motDePasse === ''}
                className="mt-2 rounded border border-border px-2 py-1 uppercase tracking-[0.08em] hover:text-text-primary disabled:opacity-50"
                data-testid="acces-proprietaire-envoi"
              >
                {enCours ? 'Envoi…' : 'Se connecter'}
              </button>
            </form>
          )}

          {refus ? (
            <p className="mt-2 leading-snug text-accent" data-testid="acces-proprietaire-refus">
              {REFUS_LABELS[refus.refus] ?? null}
              {refus.detail ? <span className="block">{refus.detail}</span> : null}
            </p>
          ) : null}

          <p className="mt-2 leading-snug text-text-disabled">
            Le mot de passe n’est jamais conservé : le back rend un jeton signé,
            gardé dans cet onglet seulement, et envoyé en en-tête.
          </p>
        </div>
      ) : null}
    </span>
  );
}
