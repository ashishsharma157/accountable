import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { api, ApiError } from "../api/client";
import { usePipeline } from "../api/hooks";
import { keys } from "../api/keys";
import type { Deal, PipelineBoard } from "../api/types";
import { Header } from "../components/layout/Header";
import { Board } from "../components/pipeline/Board";
import { TotalsStrip } from "../components/pipeline/TotalsStrip";
import { usePipelineMove } from "../components/pipeline/usePipelineMove";
import s from "../components/pipeline/pipeline.module.css";
import { SearchBox } from "../components/table/SearchBox";
import { Chips } from "../components/ui/Chips";
import type { Stage } from "../lib/stages";
import { useUI } from "../ui";
import { usePageActions } from "../usePageActions";

type QuickFilter = "all" | "late" | "month";

export default function Pipeline() {
  const ui = useUI();
  const qc = useQueryClient();
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const filter = (
    ["late", "month"].includes(sp.get("filter") ?? "") ? sp.get("filter") : "all"
  ) as QuickFilter;
  const params = { q: q || undefined, filter: filter === "all" ? undefined : filter };
  const pipeline = usePipeline(params);
  const { move } = usePipelineMove(params);
  const search = useRef<HTMLInputElement>(null);
  const [loadingMore, setLoadingMore] = useState<Stage | null>(null);
  usePageActions({ focusSearch: () => search.current?.focus() });

  const set = (k: string, v: string | null) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        if (v) n.set(k, v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );

  const addDeal = (stage: Stage = "new") => ui.openForm({ kind: "deal", prefill: { stage } });

  const more = async (stage: Stage) => {
    const board = pipeline.data;
    const col = board?.columns.find((c) => c.stage === stage);
    if (!col) return;
    setLoadingMore(stage);
    try {
      const res = await api.get<{ deals: Deal[] }>(`/pipeline/${stage}`, {
        offset: col.deals.length,
        limit: 30,
        ...params,
      });
      qc.setQueryData<PipelineBoard>(keys.pipeline(params), (b) =>
        b
          ? {
              ...b,
              columns: b.columns.map((c) =>
                c.stage === stage
                  ? {
                      ...c,
                      deals: [
                        ...c.deals,
                        ...res.deals.filter((d) => !c.deals.some((x) => x.id === d.id)),
                      ],
                    }
                  : c,
              ),
            }
          : b,
      );
    } catch (err) {
      toast.error(
        `Couldn't load more deals. ${err instanceof ApiError ? err.message : "Try again."}`,
      );
    } finally {
      setLoadingMore(null);
    }
  };

  const data = pipeline.data;
  return (
    <>
      <Header title="Pipeline" newDeal={() => addDeal()} />
      {data && <TotalsStrip board={data} />}
      <div className={s.toolbar}>
        <Chips<QuickFilter>
          label="Quick filters"
          value={filter}
          onChange={(v) => set("filter", v === "all" ? null : v)}
          options={[
            { value: "all", label: "All deals" },
            { value: "late", label: "Late", count: data?.late_count },
            { value: "month", label: "Closing this month" },
          ]}
        />
        <span className={s.spacer} />
        <SearchBox
          ref={search}
          value={q}
          onChange={(v) => set("q", v || null)}
          label="Filter cards"
          placeholder="Filter cards"
        />
      </div>
      {data && (
        <Board board={data} move={move} onAdd={addDeal} onMore={more} loadingMore={loadingMore} />
      )}
    </>
  );
}
