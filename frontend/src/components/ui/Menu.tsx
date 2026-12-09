import * as DM from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
import s from "./ui.module.css";

export interface MenuItem {
  label: ReactNode;
  onSelect: () => void;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  shortcut?: string;
}

export function Menu({
  trigger,
  items,
  label,
  align = "end",
}: {
  trigger: ReactNode;
  items: (MenuItem | "separator" | { heading: string })[];
  label?: string;
  align?: "start" | "end" | "center";
}) {
  return (
    <DM.Root modal={false}>
      <DM.Trigger asChild>{trigger}</DM.Trigger>
      <DM.Portal>
        <DM.Content className={s.menu} align={align} sideOffset={6} aria-label={label}>
          {items.map((it, i) =>
            it === "separator" ? (
              <DM.Separator key={i} className={s.menuSep} />
            ) : "heading" in it ? (
              <DM.Label key={i} className={s.menuLabel}>
                {it.heading}
              </DM.Label>
            ) : (
              <DM.Item
                key={i}
                className={[s.menuItem, it.danger && s.dangerItem].filter(Boolean).join(" ")}
                disabled={it.disabled}
                onSelect={it.onSelect}
              >
                {it.icon}
                {it.label}
                {it.shortcut && <span className={s.kbd}>{it.shortcut}</span>}
              </DM.Item>
            ),
          )}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}
