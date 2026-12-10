import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, StickyNote } from "lucide-react";
import { Controller, useForm, type UseFormRegisterReturn } from "react-hook-form";
import { toast } from "sonner";
import { useSave } from "../../api/hooks";
import type { Activity } from "../../api/types";
import { toISODateTime } from "../../lib/dates";
import { Field, fieldProps, formStyles as s } from "./Field";
import { FormDialog } from "./FormDialog";
import { linkedRecord, RecordPicker, type Picked } from "./RecordPicker";
import { toastError } from "./save";
import { activitySchema, type ActivityValues } from "./schemas";

const TYPES = [
  { value: "note", label: "Note", icon: StickyNote },
  { value: "call", label: "Call", icon: Phone },
  { value: "email", label: "Email", icon: Mail },
] as const;

function activityDefaults(record?: Activity, prefill?: Partial<Activity>): ActivityValues {
  const src = record ?? prefill;
  return {
    type: record && record.type !== "stage_change" ? record.type : "note",
    description: record?.description ?? "",
    occurred_at: (record?.occurred_at ?? toISODateTime(new Date())).slice(0, 16),
    follow_up_date: record?.follow_up_date ?? "",
    contact: linkedRecord(src?.contact_id, src?.contact_name),
    deal: linkedRecord(src?.deal_id, src?.deal_name),
  };
}

function TypeField({ register }: { register: UseFormRegisterReturn }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className={s.fieldLabel} style={{ marginBottom: 6 }}>
        Type
      </legend>
      <div className={s.segmented}>
        {TYPES.map(({ value, label, icon: Icon }) => (
          <label key={value}>
            <input type="radio" value={value} {...register} />
            <Icon size={15} aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ActivityForm({
  record,
  prefill,
  onClose,
}: {
  record?: Activity;
  prefill?: Partial<Activity>;
  onClose: () => void;
}) {
  const save = useSave<Activity>("activity");
  const form = useForm<ActivityValues, unknown, ReturnType<typeof activitySchema.parse>>({
    resolver: zodResolver(activitySchema),
    mode: "onBlur",
    defaultValues: activityDefaults(record, prefill),
  });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (body) => {
    try {
      await save.mutateAsync({ id: record?.id, body });
      toast.success("Activity saved");
      onClose();
    } catch (err) {
      toastError(err);
    }
  });
  return (
    <FormDialog
      title={record ? "Edit activity" : "Log activity"}
      onSubmit={submit}
      onClose={onClose}
      dirty={form.formState.isDirty}
      saving={save.isPending}
    >
      <TypeField register={form.register("type")} />
      <Field id="act-desc" label="Description" required error={e.description?.message}>
        <textarea
          className={s.textarea}
          {...fieldProps("act-desc", e.description?.message, true)}
          {...form.register("description")}
        />
      </Field>
      <div className={s.grid2}>
        <Field id="act-when" label="When it happened" required error={e.occurred_at?.message}>
          <input
            className={s.input}
            type="datetime-local"
            {...fieldProps("act-when", e.occurred_at?.message, true)}
            {...form.register("occurred_at")}
          />
        </Field>
        <Field
          id="act-follow"
          label="Follow-up date"
          hint="Optional. Shows on the dashboard until done."
        >
          <input
            className={s.input}
            type="date"
            id="act-follow"
            {...form.register("follow_up_date")}
          />
        </Field>
      </div>
      <Field
        id="act-contact"
        label="Contact"
        error={e.contact?.message as string | undefined}
        hint="Choose a contact, a deal or both"
      >
        <Controller
          control={form.control}
          name="contact"
          render={({ field }) => (
            <RecordPicker
              id="act-contact"
              kind="contact"
              label="Contact"
              value={field.value ?? null}
              onChange={field.onChange}
              invalid={!!e.contact}
              describedBy={e.contact ? "act-contact-error" : undefined}
            />
          )}
        />
      </Field>
      <Field id="act-deal" label="Deal">
        <Controller
          control={form.control}
          name="deal"
          render={({ field }) => (
            <RecordPicker
              id="act-deal"
              kind="deal"
              label="Deal"
              value={field.value ?? null}
              onChange={(d: Picked | null) => {
                field.onChange(d);
                if (d?.main_contact_id && !form.getValues("contact")) {
                  form.setValue(
                    "contact",
                    { id: d.main_contact_id, name: d.contact_name ?? "" },
                    { shouldDirty: true },
                  );
                }
                if (d) form.clearErrors("contact");
              }}
            />
          )}
        />
      </Field>
    </FormDialog>
  );
}
