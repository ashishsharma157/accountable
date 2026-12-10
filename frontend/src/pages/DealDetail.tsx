import { NotebookPen, Pencil, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { isDeleted, useDeal, useSave, useTimeline } from "../api/hooks";
import type { Deal } from "../api/types";
import { toastError } from "../components/forms/save";
import { Header } from "../components/layout/Header";
import { Timeline } from "../components/timeline/Timeline";
import { StageBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { CloseDate } from "../components/ui/DateCell";
import { Money } from "../components/ui/Money";
import { StageStepper } from "../components/ui/StageStepper";
import { stageLabel } from "../lib/stages";
import { useUI } from "../ui";
import { usePageActions } from "../usePageActions";
import NotFound from "./NotFound";
import s from "./pages.module.css";

export default function DealDetail() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const ui = useUI();
  const deal = useDeal(id);
  const timeline = useTimeline("deal", id);
  const save = useSave<Deal>("deal");
  const d = deal.data;
  const log = () =>
    d &&
    ui.openForm({
      kind: "activity",
      prefill: {
        deal_id: d.id,
        deal_name: d.name,
        contact_id: d.main_contact_id,
        contact_name: d.contact_name,
      },
    });
  usePageActions({
    edit: d ? () => ui.openForm({ kind: "deal", record: d }) : undefined,
    log: d ? log : undefined,
  });
  if (deal.isError || isDeleted("deal", id)) return <NotFound what="deal" />;
  if (!d) return <Header title="Deal" />;
  return (
    <>
      <Header title={d.name} />
      <section className="panel" aria-label="Stage and figures">
        <StageStepper
          stage={d.stage}
          disabled={save.isPending}
          onChange={async (stage) => {
            try {
              await save.mutateAsync({ id: d.id, body: { stage } });
              toast.success(`Moved to ${stageLabel(stage)}`);
            } catch (e) {
              toastError(e);
            }
          }}
        />
        <div className={s.figures}>
          <div className={s.figure}>
            <div className={s.lab}>Value</div>
            <div className={s.val}>
              <Money cents={d.value_cents} />
              <small>USD</small>
            </div>
          </div>
          <div className={s.figure}>
            <div className={s.lab}>Probability of close</div>
            <div className={s.val}>{d.probability}%</div>
          </div>
          <div className={s.figure}>
            <div className={s.lab}>Expected revenue</div>
            <div className={s.val}>
              <Money cents={d.expected_revenue_cents} />
              <small>USD</small>
            </div>
          </div>
        </div>
      </section>
      <div className={s.detail}>
        <section className="panel" aria-label="Details">
          <div className={s.panelHead}>
            <h2>Details</h2>
            <div className={s.actions}>
              <Button size="sm" onClick={() => ui.openForm({ kind: "deal", record: d })}>
                <Pencil size={14} aria-hidden="true" /> Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={`Delete ${d.name}`}
                onClick={() =>
                  ui.confirmDelete({
                    kind: "deal",
                    id: d.id,
                    name: d.name,
                    onDeleted: () => nav("/deals"),
                  })
                }
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </div>
          </div>
          <dl className={s.dl}>
            <dt>Stage</dt>
            <dd>
              <StageBadge stage={d.stage} />
            </dd>
            <dt>Organization</dt>
            <dd>
              {d.organization_id ? (
                <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
              ) : (
                <span className="muted">No organization</span>
              )}
            </dd>
            <dt>Main contact</dt>
            <dd>
              {d.main_contact_id ? (
                <Link to={`/contacts/${d.main_contact_id}`}>{d.contact_name}</Link>
              ) : (
                <span className="muted">No contact</span>
              )}
            </dd>
            <dt>Close date</dt>
            <dd>
              <CloseDate date={d.close_date} late={d.is_late} />
            </dd>
          </dl>
        </section>
        <section className="panel" aria-labelledby="deal-timeline">
          <div className={s.panelHead}>
            <h2 id="deal-timeline">Timeline</h2>
            <div className={s.actions}>
              <Button size="sm" variant="primary" onClick={log}>
                <NotebookPen size={14} aria-hidden="true" /> Log activity
              </Button>
            </div>
          </div>
          <Timeline
            items={timeline.data?.items ?? []}
            context="deal"
            label={`Timeline for ${d.name}`}
            emptyText="Nothing logged yet. Log a call, email or note."
          />
        </section>
      </div>
    </>
  );
}
