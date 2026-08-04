import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";

function retryQuery(failureCount: number, error: unknown) {
  const status =
    error && typeof error === "object" && "status" in error
      ? Number(error.status)
      : null;

  if (status === 401 || status === 403) {
    return false;
  }

  return failureCount < 2;
}

export function createMobileQueryClient() {
  return new QueryClient({
    defaultOptions: {
      mutations: {
        retry: false
      },
      queries: {
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: retryQuery,
        retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 3000),
        staleTime: 30 * 1000
      }
    }
  });
}

const queryClient = createMobileQueryClient();

export function MobileQueryProvider({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
