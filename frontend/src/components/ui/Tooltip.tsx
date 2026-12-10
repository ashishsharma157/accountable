import * as T from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import s from "./ui.module.css";

export function Tooltip({
  content,
  children,
  side = "right",
}: {
  content: ReactNode;
  children: ReactNode;
  side?: "right" | "top" | "bottom" | "left";
}) {
  return (
    <T.Root delayDuration={200}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content className={s.tooltip} side={side} sideOffset={8}>
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

export const TooltipProvider = T.Provider;
