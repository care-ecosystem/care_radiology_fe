import { useCallback, useMemo } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";

/**
 * Reads and writes the current page's query string through the host's router,
 * like care_fe's `useQueryParams`.
 */
export function useUrlQueryParams() {
  const router = useRouter();
  const searchStr = useRouterState({
    select: (state) => state.location.searchStr,
  });
  const params = useMemo(() => new URLSearchParams(searchStr), [searchStr]);

  const update = useCallback(
    (values: Record<string, string | undefined>) => {
      const location = router.history.location;
      const next = new URLSearchParams(location.search);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const query = next.toString();
      const href = `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
      if (href === `${location.pathname}${location.search}${location.hash}`) {
        return;
      }
      router.navigate({ href, replace: true, resetScroll: false });
    },
    [router],
  );

  return [params, update] as const;
}
