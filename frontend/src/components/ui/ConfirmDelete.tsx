import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { toast } from "sonner";
import { api } from "../../api/client";
import { useDelete, PATHS } from "../../api/hooks";
import { deleteWording, type Impact } from "../../lib/deleteImpact";
import { useUI } from "../../ui";
import { toastError } from "../forms/save";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

const DONE = {
  organization: "Organization deleted",
  contact: "Contact deleted",
  deal: "Deal deleted",
  activity: "Activity deleted",
};

/** R-TABLE-6: names the record and says what happens to linked records. Cancel is focused first. */
export function ConfirmDeleteHost() {
  const { deleting, closeDelete } = useUI();
  if (!deleting) return null;
  return (
    <ConfirmDelete key={`${deleting.kind}-${deleting.id}`} {...deleting} onClose={closeDelete} />
  );
}

export function ConfirmDelete({
  kind,
  id,
  name,
  onDeleted,
  onClose,
}: {
  kind: Impact["kind"];
  id: number;
  name: string;
  onDeleted?: () => void;
  onClose: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const del = useDelete(kind);
  const impact = useQuery({
    queryKey: ["delete-impact", kind, id],
    queryFn: () => api.get<Omit<Impact, "kind">>(`${PATHS[kind]}/${id}/delete-impact`),
    enabled: kind !== "activity",
    gcTime: 0,
  });
  const wording =
    kind === "activity"
      ? deleteWording({ kind, name })
      : impact.data
        ? deleteWording({ kind, ...impact.data } as Impact)
        : { title: `Delete ${name}?`, body: "Checking linked records…" };
  return (
    <Dialog
      open
      title={wording.title}
      description={wording.body}
      onOpenChange={(o) => !o && onClose()}
      initialFocus={() => cancelRef.current}
      footer={
        <>
          <Button ref={cancelRef} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={del.isPending || (kind !== "activity" && !impact.data)}
            onClick={async () => {
              try {
                await del.mutateAsync(id);
                toast.success(DONE[kind]);
                onClose();
                onDeleted?.();
                setTimeout(() => del.refresh(id), 0);
              } catch (e) {
                toastError(e, "That couldn't be deleted. Try again.");
              }
            }}
          >
            Delete
          </Button>
        </>
      }
    />
  );
}
