import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "../../api/client";
import { invalidateAll, keys } from "../../api/keys";
import type { Deal, MoveResult, PipelineBoard } from "../../api/types";
import { applyMove, serverIndex } from "../../lib/move";
import { stageLabel, type Stage } from "../../lib/stages";
import type { MoveTarget } from "./MoveMenu";

/** Where a move put the card: its place in the whole column, and whether it is among the cards shown. */
export interface MoveOutcome {
  index: number;
  count: number;
  shown: boolean;
}

function columnOf(board: PipelineBoard | undefined, stage: Stage) {
  return board?.columns.find((c) => c.stage === stage);
}

/**
 * The card's place in the whole target column, as the server counts it. `next` is the first card
 * past those shown, when the card goes below them.
 */
function serverTargetIndex(prev: PipelineBoard | undefined, t: MoveTarget, next?: Deal): number {
  const target = columnOf(prev, t.stage);
  const shownDeals = target?.deals ?? [];
  // The moving card's own position comes from the board, which earlier optimistic moves keep up to date.
  const deal = prev?.columns.flatMap((c) => c.deals).find((d) => d.id === t.deal.id) ?? t.deal;
  if (next) return serverIndex([...shownDeals, next], shownDeals.length, deal, t.stage);
  if (t.toEnd) return Math.max(0, (target?.count ?? 0) - (deal.stage === t.stage ? 1 : 0));
  return serverIndex(shownDeals, t.visibleIndex, deal, t.stage);
}

/** R-PIPE-5: the board changes as soon as a card is dropped; a rejected move puts it back. */
export function usePipelineMove(params: { q?: string; filter?: string }) {
  const qc = useQueryClient();
  const key = keys.pipeline(params);
  const mutation = useMutation({
    mutationFn: ({ deal, stage, index }: MoveTarget & { index: number; prev?: PipelineBoard }) =>
      api.post<MoveResult>(`/deals/${deal.id}/move`, { stage, index }),
    onError: (err, t) => {
      if (t.prev) qc.setQueryData(key, t.prev);
      const why = err instanceof ApiError ? err.message : "Something went wrong.";
      toast.error(
        `Couldn't move ${t.deal.name} to ${stageLabel(t.stage)}. ${why} It's back where it was.`,
      );
    },
    onSuccess: (res) => {
      // The server's figures replace the optimistic ones.
      qc.setQueryData<PipelineBoard>(key, (b) => {
        if (!b) return b;
        const columns = b.columns.map((c) => ({
          ...c,
          ...(b.filtered ? {} : (res.columns[c.stage] ?? {})),
          deals: c.deals.map((d) => (d.id === res.deal.id ? res.deal : d)),
        }));
        return { ...b, columns, board: b.filtered ? b.board : res.board };
      });
    },
    onSettled: () => invalidateAll(qc),
  });
  /** The first card in the target column (matching the filter, if any) past those loaded. */
  const firstUnloaded = async (stage: Stage): Promise<Deal | undefined> => {
    const loaded = columnOf(qc.getQueryData<PipelineBoard>(key), stage)?.deals.length ?? 0;
    const res = await api.get<{ deals: Deal[] }>(`/pipeline/${stage}`, {
      offset: loaded,
      limit: 1,
      ...params,
    });
    return res.deals[0];
  };
  /** Move a card; `visibleIndex` is its place among the cards shown in the target column. */
  const move = async (t: MoveTarget): Promise<MoveOutcome | null> => {
    let next: Deal | undefined;
    if (t.pastNext) {
      // The next card isn't loaded: fetch it to know where "below it" is.
      try {
        next = await firstUnloaded(t.stage);
      } catch (err) {
        toast.error(
          `Couldn't move ${t.deal.name}. ${err instanceof ApiError ? err.message : "Try again."}`,
        );
        return null;
      }
      if (!next) return null;
    }
    const prev = qc.getQueryData<PipelineBoard>(key);
    const index = serverTargetIndex(prev, t, next);
    // Optimistic update, applied at once so the card never jumps back (risk 1).
    void qc.cancelQueries({ queryKey: ["pipeline"] }, { revert: false });
    const after = prev ? applyMove(prev, t.deal.id, t.stage, t.visibleIndex, index) : undefined;
    if (after) qc.setQueryData(key, after);
    mutation.mutate({ ...t, index, prev });
    const col = columnOf(after, t.stage);
    return { index, count: col?.count ?? 0, shown: !!col?.deals.some((d) => d.id === t.deal.id) };
  };
  return { move, isPending: mutation.isPending };
}
