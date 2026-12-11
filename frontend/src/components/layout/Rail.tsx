import {
  Building2,
  CircleDollarSign,
  Keyboard,
  LayoutDashboard,
  SquareKanban,
  Users,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { Tooltip } from "../ui/Tooltip";
import s from "./layout.module.css";
import { ThemeToggle } from "./ThemeToggle";

export const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: CircleDollarSign },
  { to: "/pipeline", label: "Pipeline", icon: SquareKanban },
];

/** R-SHELL-1: the Midnight icon rail with the five sections, Dashboard first, and at its foot
 * the dark mode toggle above the shortcuts button. */
export function Rail({ onShortcuts }: { onShortcuts?: () => void }) {
  return (
    <nav className={s.rail} aria-label="Sections">
      <NavLink to="/" className={s.logo} aria-label="Accountable home" tabIndex={-1}>
        A
      </NavLink>
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <Tooltip key={to} content={label}>
          <NavLink to={to} end={end} className={s.railLink} aria-label={label}>
            <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
          </NavLink>
        </Tooltip>
      ))}
      <div className={s.railFoot}>
        <ThemeToggle />
        {onShortcuts && (
          <Tooltip content="Keyboard shortcuts (?)">
            <button type="button" aria-label="Keyboard shortcuts" onClick={onShortcuts}>
              <Keyboard size={20} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </div>
    </nav>
  );
}
