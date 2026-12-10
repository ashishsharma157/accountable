import { SHORTCUTS, type Shortcut } from "../../lib/shortcuts";
import { useUI } from "../../ui";
import { Dialog } from "../ui/Dialog";
import s from "./search.module.css";

const GROUPS: Shortcut["group"][] = ["General", "Go to", "Create", "On a page"];

/** R-SHELL-5: every keyboard shortcut, from the `?` key or the rail button. */
export function ShortcutsPanel() {
  const ui = useUI();
  return (
    <Dialog
      open={ui.shortcutsOpen}
      onOpenChange={(o) => (o ? ui.openShortcuts() : ui.closeShortcuts())}
      title="Keyboard shortcuts"
      width={720}
    >
      <div className={s.groups}>
        {GROUPS.map((g) => (
          <section key={g} className={s.group} aria-labelledby={`sc-${g}`}>
            <h3 id={`sc-${g}`}>{g}</h3>
            <ul>
              {SHORTCUTS.filter((x) => x.group === g).map((x) => (
                <li key={x.id} data-testid="shortcut">
                  <span>{x.label}</span>
                  <span className={s.keys}>
                    {x.keys.map((k, i) => (
                      <span key={k + i} style={{ display: "contents" }}>
                        {i > 0 && <span>{x.join === "then" ? "then" : x.join}</span>}
                        <kbd>{k}</kbd>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p style={{ fontSize: 13, color: "var(--ink-muted)", marginBottom: 0 }}>
        Single keys don't work while you're typing in a field.
      </p>
    </Dialog>
  );
}
