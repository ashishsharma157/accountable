import { activitySchema, contactSchema, dealSchema, organizationSchema } from "./schemas";

const err = (r: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) => Object.fromEntries((r.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

test("organization: name required, website gets https://", () => {
  expect(
    err(organizationSchema.safeParse({ name: "  ", website: "", industry: "", notes: "" })),
  ).toEqual({ name: "Enter a name" });
  expect(
    err(
      organizationSchema.safeParse({ name: "x".repeat(201), website: "", industry: "", notes: "" }),
    ).name,
  ).toMatch(/200/);
  const ok = organizationSchema.parse({
    name: " Acme ",
    website: "acme.com",
    industry: "",
    notes: "",
  });
  expect(ok).toEqual({ name: "Acme", website: "https://acme.com", industry: null, notes: null });
  expect(
    organizationSchema.parse({ name: "A", website: "http://a.io", industry: "", notes: "" })
      .website,
  ).toBe("http://a.io");
  expect(
    err(organizationSchema.safeParse({ name: "A", website: "not a site", industry: "", notes: "" }))
      .website,
  ).toMatch(/website/);
});

test("contact: email format", () => {
  const base = {
    name: "Ann",
    phone: "",
    job_title: "",
    organization: null,
    status: "lead" as const,
  };
  expect(err(contactSchema.safeParse({ ...base, email: "ann@" })).email).toMatch(/email/);
  expect(contactSchema.parse({ ...base, email: "" }).email).toBeNull();
  expect(contactSchema.parse({ ...base, email: "ann@x.com" }).email).toBe("ann@x.com");
});

test("deal: value at most two decimals, probability a whole number 0–100", () => {
  const base = {
    name: "D",
    stage: "new" as const,
    organization: { id: 4, name: "Acme" },
    main_contact: null,
    close_date: "",
  };
  expect(dealSchema.parse({ ...base, value_cents: "12,500.50", probability: "10" })).toMatchObject({
    value_cents: 1_250_050,
    probability: 10,
    close_date: null,
    organization_id: 4,
    main_contact_id: null,
  });
  expect(
    err(dealSchema.safeParse({ ...base, value_cents: "1.234", probability: "10" })).value_cents,
  ).toMatch(/two decimals/);
  expect(
    err(dealSchema.safeParse({ ...base, value_cents: "-5", probability: "10" })).value_cents,
  ).toBeTruthy();
  expect(
    err(dealSchema.safeParse({ ...base, value_cents: "", probability: "10" })).value_cents,
  ).toBe("Enter a value");
  expect(
    err(dealSchema.safeParse({ ...base, value_cents: "5", probability: "101" })).probability,
  ).toMatch(/0 to 100/);
  expect(
    err(dealSchema.safeParse({ ...base, value_cents: "5", probability: "2.5" })).probability,
  ).toMatch(/whole/);
  expect(dealSchema.parse({ ...base, value_cents: "0", probability: "0" }).value_cents).toBe(0);
});

test("activity: needs a contact or a deal", () => {
  const base = {
    type: "note" as const,
    description: "Hi",
    occurred_at: "2026-12-08T09:30",
    follow_up_date: "",
  };
  expect(err(activitySchema.safeParse({ ...base, contact: null, deal: null })).contact).toMatch(
    /contact, a deal/,
  );
  expect(
    activitySchema.parse({ ...base, contact: { id: 3, name: "Ann" }, deal: null }),
  ).toMatchObject({
    contact_id: 3,
    deal_id: null,
    occurred_at: "2026-12-08T09:30:00",
    follow_up_date: null,
  });
  expect(
    err(
      activitySchema.safeParse({
        ...base,
        description: " ",
        contact: { id: 1, name: "A" },
        deal: null,
      }),
    ).description,
  ).toBeTruthy();
});
