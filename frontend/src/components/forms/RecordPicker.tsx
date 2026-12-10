import * as Popover from "@radix-ui/react-popover";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { ChevronsUpDown, X } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../../api/client";
import type { Contact, Deal, Organization, Paged } from "../../api/types";
import { Button } from "../ui/Button";
import s from "./forms.module.css";

export type PickerKind = "organization" | "contact" | "deal";
export type Picked = {
  id: number;
  name: string;
  organization_id?: number | null;
  organization_name?: string | null;
  main_contact_id?: number | null;
  contact_name?: string | null;
};

/** The picker value for a record's link, or null when it has none. */
export function linkedRecord(id: number | null | undefined, name: string | null | undefined) {
  return id ? { id, name: name ?? "" } : null;
}

const PATH = { organization: "/organizations", contact: "/contacts", deal: "/deals" } as const;

function sub(kind: PickerKind, r: Organization | Contact | Deal): string | null {
  if (kind === "organization") return (r as Organization).industry;
  if (kind === "contact") return (r as Contact).organization_name ?? (r as Contact).email;
  return (r as Deal).organization_name;
}

/** A searchable picker for thousands of records (R-FORM-3), which can be cleared. */
export function RecordPicker({
  id,
  kind,
  label,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  kind: PickerKind;
  label: string;
  value: Picked | null;
  onChange: (v: Picked | null) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const results = useQuery({
    queryKey: ["picker", kind, q],
    queryFn: () =>
      api.get<Paged<Organization | Contact | Deal>>(PATH[kind], { q, page_size: 8, sort: "name" }),
    enabled: open,
    staleTime: 10_000,
  });
  return (
    <div className={s.picker}>
      <Popover.Root
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setQ("");
        }}
      >
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            className={s.pickerBtn}
            aria-haspopup="listbox"
            aria-expanded={open}
            data-invalid={invalid || undefined}
            aria-describedby={describedBy}
          >
            {value ? (
              <span>{value.name}</span>
            ) : (
              <span className={s.placeholder}>
                Choose {kind === "organization" ? "an" : "a"} {kind}
              </span>
            )}
            <ChevronsUpDown size={15} aria-hidden="true" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className={s.pickerPop}
            align="start"
            sideOffset={4}
            aria-label={`Choose ${label.toLowerCase()}`}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              searchRef.current?.focus();
            }}
          >
            <Command shouldFilter={false} label={`Find ${kind}`} loop>
              <Command.Input
                ref={searchRef}
                value={q}
                onValueChange={setQ}
                placeholder={`Type to find ${kind === "organization" ? "an" : "a"} ${kind}`}
                aria-label={`Find ${kind}`}
              />
              <Command.List className={s.pickerList}>
                {results.data && results.data.items.length === 0 && (
                  <div className={s.pickerEmpty}>No matches</div>
                )}
                {results.data?.items.map((r) => (
                  <Command.Item
                    key={r.id}
                    value={String(r.id)}
                    className={s.pickerItem}
                    onSelect={() => {
                      onChange(r as Picked);
                      setOpen(false);
                      setQ("");
                    }}
                  >
                    <span>{r.name}</span>
                    {sub(kind, r) && <small>{sub(kind, r)}</small>}
                  </Command.Item>
                ))}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {value && (
        <Button
          variant="ghost"
          iconOnly
          aria-label={`Clear ${label.toLowerCase()}`}
          onClick={() => onChange(null)}
        >
          <X size={16} aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
