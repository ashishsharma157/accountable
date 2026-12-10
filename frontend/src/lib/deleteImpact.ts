/** The delete dialog's wording (R-TABLE-6), built from the delete-impact counts. */

export type Impact =
  | { kind: "organization"; name: string; contacts: number; deals: number }
  | { kind: "contact"; name: string; deals: number; activities: number }
  | { kind: "deal"; name: string; activities: number }
  | { kind: "activity"; name: string };

function n(count: number, one: string, many: string) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

function and(parts: string[]) {
  return parts.length <= 1
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export function deleteWording(i: Impact): { title: string; body: string } {
  const title = `Delete ${i.name}?`;
  switch (i.kind) {
    case "organization": {
      const parts = [
        i.contacts && n(i.contacts, "contact", "contacts"),
        i.deals && n(i.deals, "deal", "deals"),
      ].filter(Boolean) as string[];
      if (!parts.length)
        return { title, body: "It has no contacts or deals. This can't be undone." };
      return { title, body: `Its ${and(parts)} will be kept, with no organization.` };
    }
    case "contact": {
      const parts: string[] = [];
      if (i.deals) parts.push(`${n(i.deals, "deal", "deals")} will be kept with no main contact`);
      if (i.activities)
        parts.push(
          `${n(i.activities, "activity", "activities")} will be kept, unlinked from this contact`,
        );
      if (!parts.length)
        return { title, body: "This contact has no deals or activities. This can't be undone." };
      return { title, body: `Their ${parts.join(", and their ")}.` };
    }
    case "deal":
      if (!i.activities)
        return { title, body: "This deal has no activities. This can't be undone." };
      return {
        title,
        body: `Its ${n(i.activities, "activity", "activities")} will be kept, unlinked from this deal, and still show in recent activity.`,
      };
    case "activity":
      return {
        title: "Delete this activity?",
        body: `“${i.name}” will be removed from every timeline. This can't be undone.`,
      };
  }
}
