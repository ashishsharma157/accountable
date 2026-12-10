import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSave } from "../../api/hooks";
import type { Deal } from "../../api/types";
import { centsToInput } from "../../lib/money";
import { defaultProbability, probabilityAfterStageChange } from "../../lib/probability";
import { STAGES, type Stage } from "../../lib/stages";
import { Field, fieldProps, formStyles as s } from "./Field";
import { FormDialog } from "./FormDialog";
import { linkedRecord, RecordPicker, type Picked } from "./RecordPicker";
import { toastError } from "./save";
import { dealSchema, type DealValues } from "./schemas";

function dealDefaults(record?: Deal, prefill?: Partial<Deal>): DealValues {
  const src = record ?? prefill;
  const stage: Stage = src?.stage ?? "new";
  return {
    name: record?.name ?? "",
    stage,
    value_cents: centsToInput(record?.value_cents),
    probability: String(record?.probability ?? defaultProbability(stage)),
    organization: linkedRecord(src?.organization_id, src?.organization_name),
    main_contact: linkedRecord(src?.main_contact_id, src?.contact_name),
    close_date: record?.close_date ?? "",
  };
}

export function DealForm({
  record,
  prefill,
  onClose,
  onSaved,
}: {
  record?: Deal;
  prefill?: Partial<Deal>;
  onClose: () => void;
  onSaved?: (d: Deal) => void;
}) {
  const save = useSave<Deal>("deal");
  const form = useForm<DealValues, unknown, ReturnType<typeof dealSchema.parse>>({
    resolver: zodResolver(dealSchema),
    mode: "onBlur",
    defaultValues: dealDefaults(record, prefill),
  });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (body) => {
    try {
      const out: Record<string, unknown> = { ...body };
      // BR-2: only send the probability when it was changed, so a stage change can reset it on the server.
      if (record && !form.formState.dirtyFields.probability && form.formState.dirtyFields.stage)
        delete out.probability;
      const saved = await save.mutateAsync({ id: record?.id, body: out });
      toast.success("Deal saved");
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toastError(err);
    }
  });
  const stageField = form.register("stage", {
    onChange: (ev) =>
      form.setValue("probability", String(probabilityAfterStageChange(ev.target.value as Stage)), {
        shouldDirty: false,
      }),
  });
  return (
    <FormDialog
      title={record ? "Edit deal" : "New deal"}
      onSubmit={submit}
      onClose={onClose}
      dirty={form.formState.isDirty}
      saving={save.isPending}
    >
      <Field id="deal-name" label="Name" required error={e.name?.message}>
        <input
          className={s.input}
          {...fieldProps("deal-name", e.name?.message, true)}
          {...form.register("name")}
        />
      </Field>
      <div className={s.grid2}>
        <Field id="deal-stage" label="Stage" required>
          <select className={s.select} id="deal-stage" aria-required {...stageField}>
            {STAGES.map((st) => (
              <option key={st.key} value={st.key}>
                {st.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="deal-value" label="Value (USD)" required error={e.value_cents?.message}>
          <div className={s.prefix}>
            <span aria-hidden="true">$</span>
            <input
              className={s.input}
              inputMode="decimal"
              {...fieldProps("deal-value", e.value_cents?.message, true)}
              {...form.register("value_cents")}
            />
          </div>
        </Field>
        <Field
          id="deal-prob"
          label="Probability of close"
          error={e.probability?.message}
          hint="Set from the stage; you can change it"
        >
          <div className={`${s.prefix} ${s.suffix}`}>
            <input
              className={s.input}
              inputMode="numeric"
              {...fieldProps("deal-prob", e.probability?.message)}
              {...form.register("probability")}
            />
            <span aria-hidden="true">%</span>
          </div>
        </Field>
        <Field id="deal-close" label="Close date">
          <input className={s.input} type="date" id="deal-close" {...form.register("close_date")} />
        </Field>
      </div>
      <Field id="deal-org" label="Organization">
        <Controller
          control={form.control}
          name="organization"
          render={({ field }) => (
            <RecordPicker
              id="deal-org"
              kind="organization"
              label="Organization"
              value={field.value ?? null}
              onChange={field.onChange}
            />
          )}
        />
      </Field>
      <Field id="deal-contact" label="Main contact">
        <Controller
          control={form.control}
          name="main_contact"
          render={({ field }) => (
            <RecordPicker
              id="deal-contact"
              kind="contact"
              label="Main contact"
              value={field.value ?? null}
              onChange={(c: Picked | null) => {
                field.onChange(c);
                // R-FORM-3: a contact chosen on a deal with no organization fills it in.
                if (c?.organization_id && !form.getValues("organization")) {
                  form.setValue(
                    "organization",
                    { id: c.organization_id, name: c.organization_name ?? "" },
                    { shouldDirty: true },
                  );
                }
              }}
            />
          )}
        />
      </Field>
    </FormDialog>
  );
}
