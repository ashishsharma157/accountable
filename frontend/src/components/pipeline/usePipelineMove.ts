import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "../../api/client";
import { invalidateAll, keys } from "../../api/keys";
import type { MoveResult, PipelineBoard } from "../../api/types";
import { applyMove, serverIndex } from "../../lib/move";
import { stageLabel } from "../../lib/stages";
import type { MoveTarget } from "./MoveMenu";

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
      toast.error(`Couldn't move ${t.deal.name} to ${stageLabel(t.stage)}. ${why} It's back where it was.`);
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
  /** Move a card; `visibleIndex` is its place among the cards shown in the target column. */
  const move = (t: MoveTarget) => {
    const prev = qc.getQueryData<PipelineBoard>(key);
    const shown = prev?.columns.find((c) => c.stage === t.stage)?.deals ?? [];
    const index = serverIndex(shown, t.visibleIndex, t.deal, t.stage);
    // Optimistic update, applied at once so the card never jumps back (risk 1).
    void qc.cancelQueries({ queryKey: ["pipeline"] }, { revert: false });
    if (prev) qc.setQueryData(key, applyMove(prev, t.deal.id, t.stage, t.visibleIndex));
    mutation.mutate({ ...t, index, prev });
  };
  return { move, isPending: mutation.isPending };
}
