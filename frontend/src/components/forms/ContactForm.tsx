import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSave } from "../../api/hooks";
import type { Contact } from "../../api/types";
import { Field, fieldProps, formStyles as s } from "./Field";
import { FormDialog } from "./FormDialog";
import { linkedRecord, RecordPicker } from "./RecordPicker";
import { toastError } from "./save";
import { contactSchema, type ContactValues } from "./schemas";

function contactDefaults(record?: Contact, prefill?: Partial<Contact>): ContactValues {
  const src = record ?? prefill;
  return {
    name: record?.name ?? "",
    email: record?.email ?? "",
    phone: record?.phone ?? "",
    job_title: record?.job_title ?? "",
    organization: linkedRecord(src?.organization_id, src?.organization_name),
    status: record?.status ?? "lead",
  };
}

export function ContactForm({
  record,
  prefill,
  onClose,
}: {
  record?: Contact;
  prefill?: Partial<Contact>;
  onClose: () => void;
}) {
  const save = useSave<Contact>("contact");
  const form = useForm<ContactValues, unknown, ReturnType<typeof contactSchema.parse>>({
    resolver: zodResolver(contactSchema),
    mode: "onBlur",
    defaultValues: contactDefaults(record, prefill),
  });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (body) => {
    try {
      await save.mutateAsync({ id: record?.id, body });
      toast.success("Contact saved");
      onClose();
    } catch (err) {
      toastError(err);
    }
  });
  return (
    <FormDialog
      title={record ? "Edit contact" : "New contact"}
      onSubmit={submit}
      onClose={onClose}
      dirty={form.formState.isDirty}
      saving={save.isPending}
    >
      <Field id="con-name" label="Name" required error={e.name?.message}>
        <input
          className={s.input}
          {...fieldProps("con-name", e.name?.message, true)}
          {...form.register("name")}
        />
      </Field>
      <div className={s.grid2}>
        <Field id="con-email" label="Email" error={e.email?.message}>
          <input
            className={s.input}
            type="email"
            {...fieldProps("con-email", e.email?.message)}
            {...form.register("email")}
          />
        </Field>
        <Field id="con-phone" label="Phone">
          <input className={s.input} type="tel" id="con-phone" {...form.register("phone")} />
        </Field>
        <Field id="con-title" label="Job title">
          <input className={s.input} id="con-title" {...form.register("job_title")} />
        </Field>
        <Field id="con-status" label="Status">
          <select className={s.select} id="con-status" {...form.register("status")}>
            <option value="lead">Lead</option>
            <option value="qualified">Qualified</option>
            <option value="customer">Customer</option>
          </select>
        </Field>
      </div>
      <Field id="con-org" label="Organization">
        <Controller
          control={form.control}
          name="organization"
          render={({ field }) => (
            <RecordPicker
              id="con-org"
              kind="organization"
              label="Organization"
              value={field.value ?? null}
              onChange={field.onChange}
            />
          )}
        />
      </Field>
    </FormDialog>
  );
}
