import { useUI } from "../../ui";
import { ActivityForm } from "./ActivityForm";
import { ContactForm } from "./ContactForm";
import { DealForm } from "./DealForm";
import { OrganizationForm } from "./OrganizationForm";

/** Renders whichever form the UI state asks for. */
export function FormHost() {
  const { form, closeForm } = useUI();
  if (!form) return null;
  const key = `${form.kind}-${form.record?.id ?? "new"}`;
  switch (form.kind) {
    case "organization":
      return <OrganizationForm key={key} record={form.record} onClose={closeForm} />;
    case "contact":
      return (
        <ContactForm key={key} record={form.record} prefill={form.prefill} onClose={closeForm} />
      );
    case "deal":
      return <DealForm key={key} record={form.record} prefill={form.prefill} onClose={closeForm} />;
    case "activity":
      return (
        <ActivityForm key={key} record={form.record} prefill={form.prefill} onClose={closeForm} />
      );
  }
}
