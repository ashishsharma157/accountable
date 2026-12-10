import { useState } from "react";
import { toast } from "sonner";
import { useSetDone } from "../../api/hooks";
import { toastError } from "../forms/save";
import s from "./timeline.module.css";

/** R-ACT-4: mark a follow-up done, or undo it, with one click or Space. Updates at once, rolls back on error. */
export function FollowUpCheckbox({
  id,
  done,
  label,
  showLabel,
}: {
  id: number;
  done: boolean;
  label: string;
  showLabel?: boolean;
}) {
  const setDone = useSetDone();
  const [checked, setChecked] = useState(done);
  // Follow the saved value when it changes from outside, such as an undo.
  const [savedDone, setSavedDone] = useState(done);
  if (done !== savedDone) {
    setSavedDone(done);
    setChecked(done);
  }
  return (
    <label className={s.check}>
      <input
        type="checkbox"
        checked={checked}
        aria-label={showLabel ? undefined : `Mark done: ${label}`}
        onChange={async (e) => {
          const next = e.target.checked;
          setChecked(next);
          try {
            await setDone.mutateAsync({ id, done: next });
            toast.success(next ? "Follow-up done" : "Follow-up reopened", {
              action: next
                ? { label: "Undo", onClick: () => setDone.mutate({ id, done: false }) }
                : undefined,
            });
          } catch (err) {
            setChecked(!next);
            toastError(err);
          }
        }}
      />
      {showLabel && (checked ? "Done" : "Mark done")}
    </label>
  );
}
