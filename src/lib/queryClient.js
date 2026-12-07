import { QueryClient } from '@tanstack/react-query';
import { retryUnlessTruncated } from '../utils/truncatedHistory';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      retry: retryUnlessTruncated,
      refetchOnWindowFocus: false,
    },
  },
});
