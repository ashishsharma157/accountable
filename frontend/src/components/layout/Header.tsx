import { Building2, CircleDollarSign, NotebookPen, Plus, Search, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useUI } from "../../ui";
import { Button } from "../ui/Button";
import { Menu } from "../ui/Menu";
import s from "./layout.module.css";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** R-SHELL-2: page title, global search box, and the "New" menu. */
export function Header({
  title,
  newDeal,
  right,
}: {
  title: string;
  newDeal?: () => void;
  right?: ReactNode;
}) {
  const ui = useUI();
  return (
    <header className={s.top}>
      <div className={s.titleBlock}>
        <div className={s.crumb}>Accountable</div>
        <h1 className={s.title}>{title}</h1>
      </div>
      <button
        type="button"
        className={s.search}
        onClick={() => ui.openSearch()}
        aria-keyshortcuts="/ Control+K"
      >
        <Search size={16} aria-hidden="true" />
        Search organizations, contacts, deals
        <kbd aria-hidden="true">{isMac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      {right}
      {newDeal ? (
        <Button variant="primary" className={s.newBtn} onClick={newDeal}>
          <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
          New deal
        </Button>
      ) : (
        <Menu
          label="New"
          trigger={
            <Button variant="primary" className={s.newBtn}>
              <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
              New
            </Button>
          }
          items={[
            {
              label: "Organization",
              icon: <Building2 size={16} aria-hidden="true" />,
              shortcut: "N O",
              onSelect: () => ui.openForm({ kind: "organization" }),
            },
            {
              label: "Contact",
              icon: <Users size={16} aria-hidden="true" />,
              shortcut: "N C",
              onSelect: () => ui.openForm({ kind: "contact" }),
            },
            {
              label: "Deal",
              icon: <CircleDollarSign size={16} aria-hidden="true" />,
              shortcut: "N D",
              onSelect: () => ui.openForm({ kind: "deal" }),
            },
            {
              label: "Activity",
              icon: <NotebookPen size={16} aria-hidden="true" />,
              shortcut: "N A",
              onSelect: () => ui.openForm({ kind: "activity" }),
            },
          ]}
        />
      )}
    </header>
  );
}
