import type { QueryClient } from "@tanstack/react-query";

export const keys = {
  meta: ["meta"] as const,
  organizations: (params?: object) => ["organizations", "list", params ?? {}] as const,
  organization: (id: number) => ["organizations", "one", id] as const,
  contacts: (params?: object) => ["contacts", "list", params ?? {}] as const,
  contactCounts: (q?: string) => ["contacts", "counts", q ?? ""] as const,
  contact: (id: number) => ["contacts", "one", id] as const,
  deals: (params?: object) => ["deals", "list", params ?? {}] as const,
  deal: (id: number) => ["deals", "one", id] as const,
  timeline: (kind: "contact" | "deal", id: number) => ["timeline", kind, id] as const,
  pipeline: (params?: object) => ["pipeline", params ?? {}] as const,
  dashboard: ["dashboard"] as const,
  search: (q: string) => ["search", q] as const,
};

/** After any write, refresh every screen's data so they all show the change (spec §8). */
export function invalidateAll(qc: QueryClient) {
  return qc.invalidateQueries({
    predicate: (q) => q.queryKey[0] !== "meta" && q.queryKey[0] !== "delete-impact",
  });
}
