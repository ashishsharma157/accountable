import { NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { isDeleted, useContact, useDeals, useTimeline } from "../api/hooks";
import type { Contact, Deal } from "../api/types";
import { Header } from "../components/layout/Header";
import { Timeline } from "../components/timeline/Timeline";
import { StageBadge, StatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { CloseDate } from "../components/ui/DateCell";
import { Money } from "../components/ui/Money";
import { useUI } from "../ui";
import { usePageActions } from "../usePageActions";
import NotFound from "./NotFound";
import s from "./pages.module.css";

export default function ContactDetail() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const ui = useUI();
  const contact = useContact(id);
  const deals = useDeals({ contact_id: id, page_size: 100 }, !!contact.data);
  const timeline = useTimeline("contact", id);
  const c = contact.data;
  const log = () =>
    c && ui.openForm({ kind: "activity", prefill: { contact_id: c.id, contact_name: c.name } });
  usePageActions({
    edit: c ? () => ui.openForm({ kind: "contact", record: c }) : undefined,
    log: c ? log : undefined,
  });
  if (contact.isError || isDeleted("contact", id)) return <NotFound what="contact" />;
  if (!c) return <Header title="Contact" />;
  return (
    <>
      <Header title={c.name} />
      <div className={s.detail}>
        <section className="panel" aria-label="Details">
          <div className={s.panelHead}>
            <h2>Details</h2>
            <div className={s.actions}>
              <Button size="sm" onClick={() => ui.openForm({ kind: "contact", record: c })}>
                <Pencil size={14} aria-hidden="true" /> Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={`Delete ${c.name}`}
                onClick={() =>
                  ui.confirmDelete({
                    kind: "contact",
                    id: c.id,
                    name: c.name,
                    onDeleted: () => nav("/contacts"),
                  })
                }
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </div>
          </div>
          <ContactFacts c={c} />
        </section>
        <div className="stack">
          <section className="panel" aria-labelledby="con-deals">
            <div className={s.panelHead}>
              <h2 id="con-deals">Deals</h2>
              <span className={s.sub}>{deals.data?.total ?? ""}</span>
              <div className={s.actions}>
                <Button
                  size="sm"
                  variant="info"
                  onClick={() =>
                    ui.openForm({
                      kind: "deal",
                      prefill: {
                        main_contact_id: c.id,
                        contact_name: c.name,
                        organization_id: c.organization_id,
                        organization_name: c.organization_name,
                      },
                    })
                  }
                >
                  <Plus size={14} aria-hidden="true" /> Add deal
                </Button>
              </div>
            </div>
            <ContactDeals deals={deals.data?.items ?? []} />
          </section>
          <section className="panel" aria-labelledby="con-timeline">
            <div className={s.panelHead}>
              <h2 id="con-timeline">Timeline</h2>
              <div className={s.actions}>
                <Button size="sm" variant="primary" onClick={log}>
                  <NotebookPen size={14} aria-hidden="true" /> Log activity
                </Button>
              </div>
            </div>
            <Timeline
              items={timeline.data?.items ?? []}
              context="contact"
              label={`Timeline for ${c.name}`}
              emptyText="Nothing logged yet. Log a call, email or note."
            />
          </section>
        </div>
      </div>
    </>
  );
}

function ContactFacts({ c }: { c: Contact }) {
  return (
    <dl className={s.dl}>
      <dt>Status</dt>
      <dd>
        <StatusBadge status={c.status} />
      </dd>
      <dt>Organization</dt>
      <dd>
        {c.organization_id ? (
          <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
        ) : (
          <span className="muted">No organization</span>
        )}
      </dd>
      <dt>Job title</dt>
      <dd>{c.job_title ?? <span className="muted">Not set</span>}</dd>
      <dt>Email</dt>
      <dd>
        {c.email ? (
          <a href={`mailto:${c.email}`}>{c.email}</a>
        ) : (
          <span className="muted">Not set</span>
        )}
      </dd>
      <dt>Phone</dt>
      <dd className="mono">{c.phone ?? <span className="muted">Not set</span>}</dd>
    </dl>
  );
}

function ContactDeals({ deals }: { deals: Deal[] }) {
  if (deals.length === 0) return <p className="muted">No deals with this contact yet.</p>;
  return (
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
        {deals.map((d) => (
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
  );
}
