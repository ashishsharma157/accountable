/** Form validation (R-FORM-2). Each schema reads the form's text fields and outputs the API body. */
import { z } from "zod";
import { parseDollars } from "../../lib/money";
import { STAGE_KEYS, type Stage } from "../../lib/stages";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const URL_RE = /^https?:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i;

export function withScheme(v: string): string {
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

const name = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(200, "Keep the name under 200 characters");
const optional = z
  .string()
  .trim()
  .transform((v) => v || null);
/** A record chosen in a picker; the API body gets its id. */
const picked = z.object({ id: z.number().int(), name: z.string() }).passthrough().nullable();
const pid = (p: { id: number } | null) => (p ? p.id : null);

export const website = z
  .string()
  .trim()
  .refine((v) => !v || URL_RE.test(withScheme(v)), "Enter a website like example.com")
  .transform((v) => (v ? withScheme(v) : null));

export const email = z
  .string()
  .trim()
  .refine((v) => !v || EMAIL_RE.test(v), "Enter an email like name@example.com")
  .transform((v) => v || null);

export const value = z
  .string()
  .trim()
  .min(1, "Enter a value")
  .refine(
    (v) => !v || parseDollars(v) !== null,
    "Enter an amount of 0 or more, with at most two decimals",
  )
  .transform((v) => parseDollars(v) as number);

export const probability = z
  .string()
  .trim()
  .refine((v) => /^\d{1,3}$/.test(v) && Number(v) <= 100, "Enter a whole number from 0 to 100")
  .transform(Number);

export const organizationSchema = z.object({
  name,
  website,
  industry: optional,
  notes: optional,
});

export const contactSchema = z
  .object({
    name,
    email,
    phone: optional,
    job_title: optional,
    organization: picked,
    status: z.enum(["lead", "qualified", "customer"]),
  })
  .transform(({ organization, ...rest }) => ({ ...rest, organization_id: pid(organization) }));

export const dealSchema = z
  .object({
    name,
    stage: z.enum(STAGE_KEYS as [Stage, ...Stage[]]),
    value_cents: value,
    probability,
    organization: picked,
    main_contact: picked,
    close_date: optional,
  })
  .transform(({ organization, main_contact, ...rest }) => ({
    ...rest,
    organization_id: pid(organization),
    main_contact_id: pid(main_contact),
  }));

export const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email"]),
    description: z.string().trim().min(1, "Enter a description").max(5000),
    occurred_at: z
      .string()
      .min(1, "Enter when it happened")
      .transform((v) => (v.length === 16 ? `${v}:00` : v)),
    follow_up_date: optional,
    contact: picked,
    deal: picked,
  })
  .refine((v) => v.contact !== null || v.deal !== null, {
    message: "Choose a contact, a deal or both",
    path: ["contact"],
  })
  .transform(({ contact, deal, ...rest }) => ({
    ...rest,
    contact_id: pid(contact),
    deal_id: pid(deal),
  }));

export type OrganizationValues = z.input<typeof organizationSchema>;
export type ContactValues = z.input<typeof contactSchema>;
export type DealValues = z.input<typeof dealSchema>;
export type ActivityValues = z.input<typeof activitySchema>;
export type PickedValue = z.input<typeof picked>;
