import * as RD from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { Button } from "./Button";
import s from "./ui.module.css";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  width?: number;
  /** Lets a form ask before closing when it has unsaved changes. */
  onAttemptClose?: () => boolean;
  initialFocus?: () => HTMLElement | null;
  /** Dialog-wide keyboard shortcuts. */
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  width,
  onAttemptClose,
  initialFocus,
  onKeyDown,
}: Props) {
  const tryClose = (e?: Event) => {
    if (onAttemptClose && !onAttemptClose()) {
      e?.preventDefault();
      return;
    }
    onOpenChange(false);
  };
  return (
    <RD.Root open={open} onOpenChange={(o) => (o ? onOpenChange(true) : tryClose())}>
      <RD.Portal>
        <RD.Overlay className={s.overlay} />
        <RD.Content
          className={s.dialog}
          style={width ? { width: `min(${width}px, calc(100vw - 32px))` } : undefined}
          aria-describedby={description ? undefined : undefined}
          onKeyDown={onKeyDown}
          onOpenAutoFocus={(e) => {
            const el = initialFocus?.();
            if (el) {
              e.preventDefault();
              el.focus();
            }
          }}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            tryClose();
          }}
          onPointerDownOutside={(e) => {
            e.preventDefault();
            tryClose();
          }}
        >
          <div className={s.dialogHead}>
            <RD.Title className={s.dialogTitle}>{title}</RD.Title>
            <RD.Close asChild>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                className={s.dialogClose}
                aria-label="Close"
                onClick={(e) => {
                  e.preventDefault();
                  tryClose();
                }}
              >
                <X size={18} aria-hidden="true" />
              </Button>
            </RD.Close>
          </div>
          {description ? (
            <RD.Description className={s.dialogDesc}>{description}</RD.Description>
          ) : (
            <RD.Description className="visually-hidden">{title}</RD.Description>
          )}
          {children}
          {footer && <div className={s.dialogFoot}>{footer}</div>}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}
