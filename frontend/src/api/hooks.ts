import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type Params } from "./client";
import { invalidateAll, keys } from "./keys";
import type {
  Activity,
  Contact,
  Dashboard,
  Deal,
  Meta,
  Organization,
  Paged,
  PipelineBoard,
  SearchResult,
} from "./types";

export function useMeta() {
  return useQuery({
    queryKey: keys.meta,
    queryFn: () => api.get<Meta>("/meta"),
    staleTime: 60_000,
  });
}

// Lists ---------------------------------------------------------------------
export function useOrganizations(params: Params) {
  return useQuery({
    queryKey: keys.organizations(params),
    queryFn: () => api.get<Paged<Organization>>("/organizations", params),
    placeholderData: keepPreviousData,
  });
}

export function useContacts(params: Params, enabled = true) {
  return useQuery({
    queryKey: keys.contacts(params),
    queryFn: () => api.get<Paged<Contact>>("/contacts", params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useContactCounts(q: string) {
  return useQuery({
    queryKey: keys.contactCounts(q),
    queryFn: () =>
      api.get<{ lead: number; qualified: number; customer: number; all: number }>(
        "/contacts/status-counts",
        { q },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useDeals(params: Params, enabled = true) {
  return useQuery({
    queryKey: keys.deals(params),
    queryFn: () => api.get<Paged<Deal>>("/deals", params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

// Records -------------------------------------------------------------------
/**
 * Records deleted in this session. Their page can still be mounted for a moment
 * after the delete (until navigation finishes), and must not fetch them again:
 * the 404 would be logged as a console error.
 */
const deleted = new Set<string>();
export const isDeleted = (kind: Kind, id: number) => deleted.has(`${kind}:${id}`);

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.organization(id),
    queryFn: () => api.get<Organization>(`/organizations/${id}`),
    retry: false,
    enabled: !isDeleted("organization", id),
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.contact(id),
    queryFn: () => api.get<Contact>(`/contacts/${id}`),
    retry: false,
    enabled: !isDeleted("contact", id),
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: keys.deal(id),
    queryFn: () => api.get<Deal>(`/deals/${id}`),
    retry: false,
    enabled: !isDeleted("deal", id),
  });
}

export function useTimeline(kind: "contact" | "deal", id: number) {
  return useQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: () =>
      api.get<Paged<Activity>>(`/${kind === "contact" ? "contacts" : "deals"}/${id}/activities`),
    enabled: !isDeleted(kind, id),
  });
}

// Views ---------------------------------------------------------------------
/** The board loads this many cards per column at first (R-PIPE-10); "Show more" adds to them. */
export const FIRST_CARDS = 50;

/**
 * The board. A refetch (after any change, or on coming back to the page) loads as many
 * cards per column as the cached board already shows, so cards loaded with "Show more"
 * stay for as long as the board is cached (R-PIPE-10).
 */
export function usePipeline(params: { q?: string; filter?: string }) {
  const qc = useQueryClient();
  const key = keys.pipeline(params);
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const shown = qc.getQueryData<PipelineBoard>(key);
      const board = await api.get<PipelineBoard>("/pipeline", params);
      const columns = await Promise.all(
        board.columns.map(async (c) => {
          let deals = c.deals;
          const had = shown?.columns.find((x) => x.stage === c.stage)?.deals.length ?? 0;
          let left = Math.min(Math.max(0, had - FIRST_CARDS), c.count - deals.length);
          while (left > 0) {
            const limit = Math.min(left, 200);
            const res = await api.get<{ deals: Deal[] }>(`/pipeline/${c.stage}`, {
              offset: deals.length,
              limit,
              ...params,
            });
            if (!res.deals.length) break;
            deals = [...deals, ...res.deals.filter((d) => !deals.some((x) => x.id === d.id))];
            left -= limit;
          }
          return deals === c.deals ? c : { ...c, deals };
        }),
      );
      return { ...board, columns };
    },
    placeholderData: keepPreviousData,
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api.get<Dashboard>("/dashboard"),
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}

/** Every open follow-up, for the dashboard's "Show all" (R-DASH-6); the dashboard itself has the first 50 per group. */
export function useAllFollowUps(enabled: boolean) {
  return useQuery({
    queryKey: ["follow-ups"],
    queryFn: () => api.get<Dashboard["follow_ups"]>("/follow-ups"),
    enabled,
  });
}

export function useSearch(q: string) {
  const term = q.trim();
  return useQuery({
    queryKey: keys.search(term),
    queryFn: () => api.get<SearchResult>("/search", { q: term }),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  });
}

// Writes --------------------------------------------------------------------
export type Kind = "organization" | "contact" | "deal" | "activity";
export const PATHS: Record<Kind, string> = {
  organization: "/organizations",
  contact: "/contacts",
  deal: "/deals",
  activity: "/activities",
};

export function useSave<T>(kind: Kind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: object }) =>
      id ? api.patch<T>(`${PATHS[kind]}/${id}`, body) : api.post<T>(PATHS[kind], body),
    onSuccess: () => invalidateAll(qc),
  });
}

/** Deletes without refreshing; call `refresh` after leaving a deleted record's page, so it isn't fetched again. */
export function useDelete(kind: Kind) {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (id: number) => api.del(`${PATHS[kind]}/${id}`),
    onSuccess: (_data, id) => {
      deleted.add(`${kind}:${id}`);
    },
  });
  const refresh = (id: number) => {
    const group = `${kind === "activity" ? "activities" : `${kind}s`}`;
    qc.removeQueries({ queryKey: [group, "one", id] });
    if (kind === "contact" || kind === "deal")
      qc.removeQueries({ queryKey: ["timeline", kind, id] });
    return invalidateAll(qc);
  };
  return { ...mutation, refresh };
}

export function useSetDone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}/done`, { done }),
    onSuccess: () => invalidateAll(qc),
  });
}
