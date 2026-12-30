import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchMarketsSectorDetail } from '../lib/api';

/**
 * Le détail d'un secteur d'un pays, sociétés servies par pages (P30, Japon).
 *
 * Un secteur de Tokyo compte des centaines de sociétés (l'industrie : 975 le
 * 28/12, 393 ko entière) : la première page part au clic, les suivantes à la
 * demande (`companies_offset`, `companies_limit`, back #1473). Le serveur
 * sert à chaque page le secteur et ses industries entiers ; seules les
 * sociétés sont découpées, poids calculés sur le secteur entier.
 * La page suivante se lit dans `companies_page` : aucune n'est devinée.
 */
export function useMarketsSectorDetailPages(sectorKey, market, pageSize) {
  return useInfiniteQuery({
    queryKey: ['markets', 'sector-performance', sectorKey, { market, pageSize }],
    queryFn: ({ pageParam }) => fetchMarketsSectorDetail(sectorKey, market, { offset: pageParam, limit: pageSize }),
    initialPageParam: 0,
    getNextPageParam: (last) => {
      const p = last?.data?.companies_page;
      if (!p || typeof p.offset !== 'number' || typeof p.returned !== 'number' || typeof p.total !== 'number') {
        return undefined;
      }
      const next = p.offset + p.returned;
      return p.returned > 0 && next < p.total ? next : undefined;
    },
    enabled: !!sectorKey && !!market && !!pageSize,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}

/**
 * Les pages lues, en une réponse : la première telle que servie, ses sociétés
 * suivies de celles des pages suivantes, et `companies_page` qui dit combien
 * sont chargées sur combien. `null` tant qu'aucune page n'est lue.
 */
export function mergeSectorDetailPages(pages) {
  if (!Array.isArray(pages) || pages.length === 0) return null;
  const first = pages[0];
  if (!first || typeof first !== 'object' || first.data == null) return first ?? null;
  const companies = pages.flatMap((p) => (Array.isArray(p?.data?.companies) ? p.data.companies : []));
  const page = first.data.companies_page;
  return {
    ...first,
    data: {
      ...first.data,
      companies,
      ...(page ? { companies_page: { ...page, offset: 0, returned: companies.length } } : {}),
    },
  };
}
