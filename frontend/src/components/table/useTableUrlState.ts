import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { readTableState, writeTableState, type TableState } from "./tableState";

export function useTableUrlState(filterKey?: string) {
  const [sp, setSp] = useSearchParams();
  const state = useMemo(() => readTableState(sp, filterKey), [sp, filterKey]);
  const update = useCallback(
    (patch: Partial<TableState>, opts?: { replace?: boolean }) =>
      setSp((prev) => writeTableState(prev, patch, filterKey), { replace: opts?.replace }),
    [setSp, filterKey],
  );
  return [state, update] as const;
}
