import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { getTheme, subscribeTheme, toggleTheme } from "../../lib/theme";
import { Tooltip } from "../ui/Tooltip";

/** R-SHELL-7: the rail's dark mode switch. The tooltip names the mode it switches to. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, getTheme) === "dark";
  const Icon = dark ? Sun : Moon;
  return (
    <Tooltip content={dark ? "Light mode (T)" : "Dark mode (T)"}>
      <button type="button" aria-label="Dark mode" aria-pressed={dark} onClick={toggleTheme}>
        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}
