import * as RD from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { Building2, CircleDollarSign, Search, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSearch } from "../../api/hooks";
import { highlightParts } from "../../lib/highlight";
import { formatMoney } from "../../lib/money";
import { useUI } from "../../ui";
import { StageBadge } from "../ui/Badge";
import overlay from "../ui/ui.module.css";
import s from "./search.module.css";

export function Highlight({ text, q }: { text: string; q: string }) {
  return (
    <>
      {highlightParts(text, q).map((p, i) =>
        p.match ? (
          <mark key={i} className={s.mark}>
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** R-SEARCH-1 and 2: search everything, grouped by kind, from anywhere. */
export function CommandPalette() {
  const ui = useUI();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const term = q.trim();
  const search = useSearch(term);
  const data = term.length >= 2 ? search.data : undefined;
  const close = () => {
    ui.closeSearch();
    setQ("");
  };
  const go = (path: string) => {
    close();
    nav(path);
  };
  const seeAll = (kind: string, label: string) => (
    <Command.Item
      value={`all-${kind}`}
      className={s.item}
      onSelect={() => go(`/${kind}?q=${encodeURIComponent(term)}`)}
    >
      <span className={s.icon} aria-hidden="true">
        <Search size={15} />
      </span>
      <span className={s.seeAll}>
        See all {label} matching “{term}”
      </span>
    </Command.Item>
  );
  const total = data ? data.organizations.length + data.contacts.length + data.deals.length : 0;
  return (
    <RD.Root open={ui.searchOpen} onOpenChange={(o) => (o ? ui.openSearch() : close())}>
      <RD.Portal>
        <RD.Overlay className={overlay.overlay} />
        <RD.Content className={s.palette} aria-describedby={undefined}>
          <RD.Title className="visually-hidden">Search</RD.Title>
          <Command shouldFilter={false} label="Search organizations, contacts and deals" loop>
            <div className={s.inputRow}>
              <Search size={18} aria-hidden="true" />
              <Command.Input
                className={s.input}
                value={q}
                onValueChange={setQ}
                placeholder="Search organizations, contacts, deals"
              />
              <span className={s.esc} aria-hidden="true">
                Esc
              </span>
            </div>
            {term.length < 2 ? (
              <div className={s.hint}>Type at least 2 characters to search.</div>
            ) : data && total === 0 ? (
              <div className={s.hint} role="status">
                No matches for “{term}”.
              </div>
            ) : null}
            <Command.List className={s.list} hidden={!data || total === 0}>
              {data && data.organizations.length > 0 && (
                <Command.Group heading="Organizations">
                  {data.organizations.map((o) => (
                    <Command.Item
                      key={o.id}
                      value={`org-${o.id}`}
                      className={s.item}
                      onSelect={() => go(`/organizations/${o.id}`)}
                    >
                      <span className={s.icon} aria-hidden="true">
                        <Building2 size={15} />
                      </span>
                      <span className={s.main}>
                        <span className={s.name}>
                          <Highlight text={o.name} q={term} />
                        </span>
                        {o.industry && (
                          <span className={s.meta}>
                            {" "}
                            · <Highlight text={o.industry} q={term} />
                          </span>
                        )}
                      </span>
                    </Command.Item>
                  ))}
                  {seeAll("organizations", "organizations")}
                </Command.Group>
              )}
              {data && data.contacts.length > 0 && (
                <Command.Group heading="Contacts">
                  {data.contacts.map((c) => (
                    <Command.Item
                      key={c.id}
                      value={`contact-${c.id}`}
                      className={s.item}
                      onSelect={() => go(`/contacts/${c.id}`)}
                    >
                      <span className={s.icon} aria-hidden="true">
                        <Users size={15} />
                      </span>
                      <span className={s.main}>
                        <div className={s.name}>
                          <Highlight text={c.name} q={term} />
                        </div>
                        <div className={s.meta}>
                          {c.email && <Highlight text={c.email} q={term} />}
                          {c.email && c.organization_name && " · "}
                          {c.organization_name}
                        </div>
                      </span>
                    </Command.Item>
                  ))}
                  {seeAll("contacts", "contacts")}
                </Command.Group>
              )}
              {data && data.deals.length > 0 && (
                <Command.Group heading="Deals">
                  {data.deals.map((d) => (
                    <Command.Item
                      key={d.id}
                      value={`deal-${d.id}`}
                      className={s.item}
                      onSelect={() => go(`/deals/${d.id}`)}
                    >
                      <span className={s.icon} aria-hidden="true">
                        <CircleDollarSign size={15} />
                      </span>
                      <span className={s.main}>
                        <div className={s.name}>
                          <Highlight text={d.name} q={term} />
                        </div>
                        <div className={s.meta}>
                          {formatMoney(d.value_cents)}
                          {d.organization_name && ` · ${d.organization_name}`}
                        </div>
                      </span>
                      <StageBadge stage={d.stage} />
                    </Command.Item>
                  ))}
                  {seeAll("deals", "deals")}
                </Command.Group>
              )}
            </Command.List>
            <div className={s.foot} aria-hidden="true">
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> to move
              </span>
              <span>
                <kbd>Enter</kbd> to open
              </span>
              <span>
                <kbd>Esc</kbd> to close
              </span>
            </div>
          </Command>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}
