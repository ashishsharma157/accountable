import type { ReactNode } from "react";
import type { Deal } from "../../api/types";
import { STAGES, type Stage } from "../../lib/stages";
import { Menu } from "../ui/Menu";

export interface MoveTarget {
  deal: Deal;
  stage: Stage;
  /** index among the cards shown in the target column, after taking this card out */
  visibleIndex: number;
  /** to the very end of the column, including cards not loaded yet */
  toEnd?: boolean;
  /** below the next card in this column (or matching the filter), which isn't loaded yet */
  pastNext?: boolean;
}

/** R-PIPE-6: "Move to…" for people who prefer menus: another stage, or a position in this one. */
export function MoveMenu({
  deal,
  position,
  count,
  total = count,
  onMove,
  trigger,
}: {
  deal: Deal;
  position: number;
  /** cards shown in the column */
  count: number;
  /** cards in the column, including those "Show more" hasn't loaded */
  total?: number;
  onMove: (t: MoveTarget) => void;
  trigger: ReactNode;
}) {
  const i = position - 1;
  const lastShown = i >= count - 1;
  // The last card shown moves below the next card, which isn't loaded yet (the next matching one when filtered).
  const down = lastShown ? { visibleIndex: i, pastNext: true } : { visibleIndex: i + 1 };
  return (
    <Menu
      label={`Move ${deal.name}`}
      trigger={trigger}
      items={[
        { heading: "Move to stage" },
        ...STAGES.filter((s) => s.key !== deal.stage).map((s) => ({
          label: s.label,
          onSelect: () => onMove({ deal, stage: s.key, visibleIndex: 0 }),
        })),
        "separator",
        { heading: "Position in this column" },
        {
          label: "Move up",
          disabled: i <= 0,
          onSelect: () => onMove({ deal, stage: deal.stage, visibleIndex: i - 1 }),
        },
        {
          label: "Move down",
          disabled: i >= total - 1,
          onSelect: () => onMove({ deal, stage: deal.stage, ...down }),
        },
        {
          label: "Top of column",
          disabled: i <= 0,
          onSelect: () => onMove({ deal, stage: deal.stage, visibleIndex: 0 }),
        },
        {
          label: "Bottom of column",
          disabled: i >= total - 1,
          onSelect: () => onMove({ deal, stage: deal.stage, visibleIndex: count - 1, toEnd: true }),
        },
      ]}
    />
  );
}
