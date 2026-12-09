import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import s from "./forms.module.css";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** A record form in a modal (R-FORM-1). Ctrl/⌘+Enter saves, Esc cancels, unsaved changes ask first (R-FORM-5). */
export function FormDialog({
  title,
  onSubmit,
  onClose,
  dirty,
  saving,
  saveLabel = "Save",
  children,
  width,
}: {
  title: string;
  onSubmit: (e?: FormEvent) => void;
  onClose: () => void;
  dirty: boolean;
  saving?: boolean;
  saveLabel?: string;
  children: ReactNode;
  width?: number;
}) {
  const [asking, setAsking] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const attemptClose = () => {
    if (dirty && !asking) {
      setAsking(true);
      setTimeout(() => keepRef.current?.focus(), 0);
      return false;
    }
    return true;
  };
  return (
    <Dialog
      open
      title={title}
      width={width}
      onOpenChange={(o) => !o && onClose()}
      onAttemptClose={attemptClose}
      initialFocus={() => formRef.current?.querySelector<HTMLElement>("input:not([type=radio]),textarea,select,button[aria-haspopup]") ?? null}
    >
      <form
        ref={formRef}
        className={s.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(e);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            onSubmit();
          }
        }}
      >
        {children}
        {asking ? (
          <div className={s.discard} role="alertdialog" aria-label="Unsaved changes">
            <p>Discard your unsaved changes?</p>
            <Button ref={keepRef} size="sm" onClick={() => setAsking(false)}>
              Keep editing
            </Button>
            <Button size="sm" variant="danger" onClick={onClose}>
              Discard
            </Button>
          </div>
        ) : (
          <div className="row" style={{ justifyContent: "flex-end", marginTop: 6 }}>
            <span className="muted" style={{ marginRight: "auto", fontSize: 12 }}>
              {isMac ? "⌘" : "Ctrl"}+Enter to save · Esc to cancel
            </span>
            <Button onClick={() => (attemptClose() ? onClose() : undefined)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving…" : saveLabel}
            </Button>
          </div>
        )}
      </form>
    </Dialog>
  );
}
