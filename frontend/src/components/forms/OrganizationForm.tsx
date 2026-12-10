import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSave } from "../../api/hooks";
import type { Organization } from "../../api/types";
import { Field, fieldProps, formStyles as s } from "./Field";
import { FormDialog } from "./FormDialog";
import { toastError } from "./save";
import { organizationSchema, type OrganizationValues } from "./schemas";

function organizationDefaults(record?: Organization): OrganizationValues {
  return {
    name: record?.name ?? "",
    website: record?.website?.replace(/^https:\/\//, "") ?? "",
    industry: record?.industry ?? "",
    notes: record?.notes ?? "",
  };
}

export function OrganizationForm({
  record,
  onClose,
  onSaved,
}: {
  record?: Organization;
  onClose: () => void;
  onSaved?: (o: Organization) => void;
}) {
  const save = useSave<Organization>("organization");
  const form = useForm<OrganizationValues, unknown, ReturnType<typeof organizationSchema.parse>>({
    resolver: zodResolver(organizationSchema),
    mode: "onBlur",
    defaultValues: organizationDefaults(record),
  });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (body) => {
    try {
      const saved = await save.mutateAsync({ id: record?.id, body });
      toast.success("Organization saved");
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toastError(err);
    }
  });
  return (
    <FormDialog
      title={record ? "Edit organization" : "New organization"}
      onSubmit={submit}
      onClose={onClose}
      dirty={form.formState.isDirty}
      saving={save.isPending}
    >
      <Field id="org-name" label="Name" required error={e.name?.message}>
        <input
          className={s.input}
          {...fieldProps("org-name", e.name?.message, true)}
          {...form.register("name")}
        />
      </Field>
      <div className={s.grid2}>
        <Field id="org-website" label="Website" error={e.website?.message}>
          <input
            className={s.input}
            placeholder="example.com"
            {...fieldProps("org-website", e.website?.message)}
            {...form.register("website")}
          />
        </Field>
        <Field id="org-industry" label="Industry" error={e.industry?.message}>
          <input
            className={s.input}
            {...fieldProps("org-industry")}
            {...form.register("industry")}
          />
        </Field>
      </div>
      <Field id="org-notes" label="Notes">
        <textarea className={s.textarea} id="org-notes" {...form.register("notes")} />
      </Field>
    </FormDialog>
  );
}
