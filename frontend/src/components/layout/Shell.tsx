import { Outlet } from "react-router-dom";
import { useUI } from "../../ui";
import { useShortcuts } from "../../useShortcuts";
import { Rail } from "./Rail";
import s from "./layout.module.css";

export function Shell({ hosts }: { hosts?: React.ReactNode }) {
  const ui = useUI();
  useShortcuts();
  return (
    <div className={s.app}>
      <Rail onShortcuts={ui.openShortcuts} />
      <main className={s.main} id="main">
        <Outlet />
      </main>
      {hosts}
    </div>
  );
}
