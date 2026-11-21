import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../lib/api';

// Porté du labo (lot 1, tâche 6, corrigé au lot 3) : vérifié une seule fois
// par session, le voyant restait « SVC OK » après l'arrêt du back.
export const HEALTH_REFETCH_MS = 60_000;

/**
 * Santé du back pour le voyant de la barre d'état. `retry: 0` : un back
 * injoignable doit se lire tout de suite comme tel, pas après une tentative
 * silencieuse de plus.
 */
export function useHealth() {
  return useQuery({
    queryKey: ['service', 'health'],
    queryFn: fetchHealth,
    staleTime: HEALTH_REFETCH_MS,
    refetchInterval: HEALTH_REFETCH_MS,
    retry: 0,
  });
}

/**
 * La raison d'un échec, en français, pour l'infobulle du voyant. Quand le back
 * a répondu, son statut et son propre `detail` sont relayés TELS QUELS. Quand il
 * n'a pas répondu, le message du client HTTP est traduit sans inventer de
 * cause : le navigateur ne dit pas laquelle, et une origine refusée par CORS se
 * présente exactement comme un serveur arrêté.
 */
export function healthFailureReason(error) {
  if (!error) return null;
  const status = error.response?.status;
  const detail = error.response?.data?.detail;
  if (status) {
    return `Le back a répondu HTTP ${status}${typeof detail === 'string' ? ` : ${detail}` : ''}`;
  }
  const message = error.message ?? '';
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || /timeout/i.test(message)) {
    return 'Back injoignable : délai d’attente dépassé, aucune réponse reçue';
  }
  if (error.code === 'ERR_NETWORK' || message === 'Network Error') {
    return 'Back injoignable : aucune réponse du réseau (serveur arrêté, connexion coupée ou origine refusée par CORS — le navigateur ne dit pas laquelle)';
  }
  return `Back injoignable : ${message || 'aucune réponse'}`;
}

const PARIS_STAMP = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Ce que dit le voyant, en fonction pure de la requête. Trois états, et aucun
 * ne bloque la coquille : en attente (`SVC …`), joignable (`SVC OK`), en échec
 * (`SVC —`, la raison en infobulle). Un 200 dont le `status` servi n'est pas
 * `ok` n'est pas un OK. Mesuré sur la production le 2026-11-21 :
 * `{status: "ok", db: {postgres_connected: true}, cache: {redis_connected: true}, timestamp}`.
 */
export function healthLight({ data, error, isPending }) {
  if (error) return { text: 'SVC —', ok: false, title: healthFailureReason(error) };
  if (data && data.status === 'ok') {
    const parts = ['/api/v1/health : ok'];
    if (data.db?.postgres_connected === false) parts.push('base Postgres non connectée');
    if (data.cache?.redis_connected === false) parts.push('cache Redis non connecté');
    const at = data.timestamp ? new Date(data.timestamp) : null;
    // Un horodatage illisible n'est pas affiché comme une date : il est relayé tel quel.
    if (at && !Number.isNaN(at.getTime())) parts.push(`relevé le ${PARIS_STAMP.format(at)} (Paris)`);
    else if (data.timestamp) parts.push(`relevé ${data.timestamp}`);
    return { text: 'SVC OK', ok: true, title: parts.join(' · ') };
  }
  if (isPending) return { text: 'SVC …', ok: null, title: 'Vérification de /api/v1/health en cours' };
  return { text: 'SVC —', ok: false, title: `Statut servi : ${data?.status ?? 'absent'}` };
}
