/** App-wide UI state: which form, search or panel is open, and the current page's actions. */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Activity, Contact, Deal, Organization } from "./api/types";

export type FormRequest =
  | { kind: "organization"; record?: Organization }
  | { kind: "contact"; record?: Contact; prefill?: Partial<Contact> }
  | { kind: "deal"; record?: Deal; prefill?: Partial<Deal> }
  | { kind: "activity"; record?: Activity; prefill?: Partial<Activity> };

export type DeleteRequest =
  | { kind: "organization"; id: number; name: string; onDeleted?: () => void }
  | { kind: "contact"; id: number; name: string; onDeleted?: () => void }
  | { kind: "deal"; id: number; name: string; onDeleted?: () => void }
  | { kind: "activity"; id: number; name: string; onDeleted?: () => void };

/** What E, L and F do on the current page (spec §3.11). */
export interface PageActions {
  edit?: () => void;
  log?: () => void;
  focusSearch?: () => void;
}

interface UI {
  form: FormRequest | null;
  openForm: (r: FormRequest) => void;
  closeForm: () => void;
  deleting: DeleteRequest | null;
  confirmDelete: (r: DeleteRequest) => void;
  closeDelete: () => void;
  searchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  shortcutsOpen: boolean;
  openShortcuts: () => void;
  closeShortcuts: () => void;
  /** The current page's actions, read when a shortcut is pressed. */
  pageActions: () => PageActions;
  setPageActions: (actions: PageActions) => void;
  anyOpen: () => boolean;
}

const Ctx = createContext<UI | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [form, setForm] = useState<FormRequest | null>(null);
  const [deleting, setDeleting] = useState<DeleteRequest | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const pageActionsRef = useRef<PageActions>({});
  const pageActions = useCallback(() => pageActionsRef.current, []);
  const setPageActions = useCallback((actions: PageActions) => {
    pageActionsRef.current = actions;
  }, []);

  const value = useMemo<UI>(
    () => ({
      form,
      openForm: (r) => setForm(r),
      closeForm: () => setForm(null),
      deleting,
      confirmDelete: (r) => setDeleting(r),
      closeDelete: () => setDeleting(null),
      searchOpen,
      openSearch: () => setSearchOpen(true),
      closeSearch: () => setSearchOpen(false),
      shortcutsOpen,
      openShortcuts: () => setShortcutsOpen(true),
      closeShortcuts: () => setShortcutsOpen(false),
      pageActions,
      setPageActions,
      anyOpen: () => !!(form || deleting || searchOpen || shortcutsOpen),
    }),
    [form, deleting, searchOpen, shortcutsOpen, pageActions, setPageActions],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI(): UI {
  const v = useContext(Ctx);
  if (!v) throw new Error("useUI outside UIProvider");
  return v;
}
