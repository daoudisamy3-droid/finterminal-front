import { useQuery } from '@tanstack/react-query';
import { fetchTickerEarningsDocument } from '../lib/api';

// Le texte d'UN document, monté seulement au clic. Un dépôt EDGAR ne change plus
// (cache 30 jours au back) ; `retry: 0` : un essai de plus relirait la SEC
// jusqu'à 18 s, le bouton « Réessayer » le fait à la demande.
export function useTickerEarningsDocument(symbol, { accession, document, part }) {
  return useQuery({
    queryKey: ['ticker', symbol, 'earnings-document', accession, document, part],
    queryFn: () => fetchTickerEarningsDocument(symbol, { accession, document, part }),
    enabled: !!symbol && !!accession,
    staleTime: 24 * 60 * 60 * 1000,
    retry: 0,
  });
}
