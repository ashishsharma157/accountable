import type { ReactNode } from "react";
import type { Deal } from "../../api/types";
import { STAGES, type Stage } from "../../lib/stages";
import { Menu } from "../ui/Menu";

export interface MoveTarget {
  deal: Deal;
  stage: Stage;
  /** index among the cards shown in the target column, after taking this card out */
  visibleIndex: number;
}

/** R-PIPE-6: "Move to…" for people who prefer menus: another stage, or a position in this one. */
export function MoveMenu({ deal, position, count, onMove, trigger }: { deal: Deal; position: number; count: number; onMove: (t: MoveTarget) => void; trigger: ReactNode }) {
  const i = position - 1;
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
        { label: "Move up", disabled: i <= 0, onSelect: () => onMove({ deal, stage: deal.stage, visibleIndex: i - 1 }) },
        { label: "Move down", disabled: i >= count - 1, onSelect: () => onMove({ deal, stage: deal.stage, visibleIndex: i + 1 }) },
        { label: "Top of column", disabled: i <= 0, onSelect: () => onMove({ deal, stage: deal.stage, visibleIndex: 0 }) },
        { label: "Bottom of column", disabled: i >= count - 1, onSelect: () => onMove({ deal, stage: deal.stage, visibleIndex: count - 1 }) },
      ]}
    />
  );
}
