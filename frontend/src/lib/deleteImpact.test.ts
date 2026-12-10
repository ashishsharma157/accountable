import { deleteWording } from "./deleteImpact";

test("organization, plural, singular and zero", () => {
  expect(
    deleteWording({ kind: "organization", name: "Brightline Logistics", contacts: 4, deals: 3 }),
  ).toEqual({
    title: "Delete Brightline Logistics?",
    body: "Its 4 contacts and 3 deals will be kept, with no organization.",
  });
  expect(deleteWording({ kind: "organization", name: "A", contacts: 1, deals: 0 }).body).toBe(
    "Its 1 contact will be kept, with no organization.",
  );
  expect(deleteWording({ kind: "organization", name: "A", contacts: 0, deals: 1 }).body).toBe(
    "Its 1 deal will be kept, with no organization.",
  );
  expect(deleteWording({ kind: "organization", name: "A", contacts: 0, deals: 0 }).body).toMatch(
    /no contacts or deals/,
  );
});

test("contact", () => {
  expect(deleteWording({ kind: "contact", name: "Ann Lee", deals: 2, activities: 5 }).body).toBe(
    "Their 2 deals will be kept with no main contact, and their 5 activities will be kept, unlinked from this contact.",
  );
  expect(deleteWording({ kind: "contact", name: "Ann", deals: 0, activities: 1 }).body).toBe(
    "Their 1 activity will be kept, unlinked from this contact.",
  );
  expect(deleteWording({ kind: "contact", name: "Ann", deals: 1, activities: 0 }).body).toBe(
    "Their 1 deal will be kept with no main contact.",
  );
  expect(deleteWording({ kind: "contact", name: "Ann", deals: 0, activities: 0 }).body).toMatch(
    /no deals or activities/,
  );
});

test("deal and activity", () => {
  expect(deleteWording({ kind: "deal", name: "Acme renewal", activities: 3 }).body).toBe(
    "Its 3 activities will be kept, unlinked from this deal, and still show in recent activity.",
  );
  expect(deleteWording({ kind: "deal", name: "X", activities: 1 }).body).toMatch(
    /^Its 1 activity will/,
  );
  expect(deleteWording({ kind: "deal", name: "X", activities: 0 }).body).toMatch(/no activities/);
  expect(deleteWording({ kind: "activity", name: "Called Ann" }).title).toBe(
    "Delete this activity?",
  );
});
