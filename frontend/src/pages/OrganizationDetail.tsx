import { Pencil, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { isDeleted, useContacts, useDeals, useOrganization } from "../api/hooks";
import { Header } from "../components/layout/Header";
import { StageBadge, StatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { CloseDate } from "../components/ui/DateCell";
import { Money } from "../components/ui/Money";
import { useUI } from "../ui";
import { usePageActions } from "../usePageActions";
import NotFound from "./NotFound";
import s from "./pages.module.css";

export default function OrganizationDetail() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const ui = useUI();
  const org = useOrganization(id);
  const contacts = useContacts({ organization_id: id, page_size: 100 }, !!org.data);
  const deals = useDeals({ organization_id: id, page_size: 100 }, !!org.data);
  const o = org.data;
  usePageActions({ edit: o ? () => ui.openForm({ kind: "organization", record: o }) : undefined });
  if (org.isError || isDeleted("organization", id)) return <NotFound what="organization" />;
  if (!o) return <Header title="Organization" />;
  return (
    <>
      <Header title={o.name} />
      <div className={s.detail}>
        <section className="panel" aria-label="Details">
          <div className={s.panelHead}>
            <h2>Details</h2>
            <div className={s.actions}>
              <Button size="sm" onClick={() => ui.openForm({ kind: "organization", record: o })}>
                <Pencil size={14} aria-hidden="true" /> Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={`Delete ${o.name}`}
                onClick={() =>
                  ui.confirmDelete({
                    kind: "organization",
                    id: o.id,
                    name: o.name,
                    onDeleted: () => nav("/organizations"),
                  })
                }
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </div>
          </div>
          <dl className={s.dl}>
            <dt>Name</dt>
            <dd>{o.name}</dd>
            <dt>Industry</dt>
            <dd>{o.industry ?? <span className="muted">Not set</span>}</dd>
            <dt>Website</dt>
            <dd>
              {o.website ? (
                <a href={o.website} target="_blank" rel="noreferrer">
                  {o.website.replace(/^https?:\/\//, "")}
                </a>
              ) : (
                <span className="muted">Not set</span>
              )}
            </dd>
            <dt>Open deals</dt>
            <dd className="mono">{o.open_deal_count}</dd>
            <dt>Open value</dt>
            <dd>
              <Money cents={o.open_value_cents} /> <small className="muted">USD</small>
            </dd>
          </dl>
          {o.notes && <p className={s.notes}>{o.notes}</p>}
        </section>
        <div className="stack">
          <section className="panel" aria-labelledby="org-contacts">
            <div className={s.panelHead}>
              <h2 id="org-contacts">Contacts</h2>
              <span className={s.sub}>{o.contact_count}</span>
              <div className={s.actions}>
                <Button
                  size="sm"
                  variant="info"
                  onClick={() =>
                    ui.openForm({
                      kind: "contact",
                      prefill: { organization_id: o.id, organization_name: o.name },
                    })
                  }
                >
                  <Plus size={14} aria-hidden="true" /> Add contact
                </Button>
              </div>
            </div>
            {contacts.data?.items.length ? (
              <table className={s.miniTable}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Job title</th>
                    <th>Status</th>
                    <th>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {contacts.data.items.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                      </td>
                      <td>{c.job_title}</td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                      <td>{c.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">No contacts yet.</p>
            )}
          </section>
          <section className="panel" aria-labelledby="org-deals">
            <div className={s.panelHead}>
              <h2 id="org-deals">Deals</h2>
              <span className={s.sub}>{o.deal_count}</span>
              <div className={s.actions}>
                <Button
                  size="sm"
                  variant="info"
                  onClick={() =>
                    ui.openForm({
                      kind: "deal",
                      prefill: { organization_id: o.id, organization_name: o.name },
                    })
                  }
                >
                  <Plus size={14} aria-hidden="true" /> Add deal
                </Button>
              </div>
            </div>
            {deals.data?.items.length ? (
              <table className={s.miniTable}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Stage</th>
                    <th className={s.num}>Value (USD)</th>
                    <th>Close date</th>
                  </tr>
                </thead>
                <tbody>
                  {deals.data.items.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <Link to={`/deals/${d.id}`}>{d.name}</Link>
                      </td>
                      <td>
                        <StageBadge stage={d.stage} />
                      </td>
                      <td className={s.num}>
                        <Money cents={d.value_cents} />
                      </td>
                      <td>
                        <CloseDate date={d.close_date} late={d.is_late} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">No deals yet.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
