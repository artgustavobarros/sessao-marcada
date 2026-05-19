import type { EventResult } from "../../../src/lib/api";
import {
  archiveEventValue,
  removeEventFromList,
  updateEventInList,
  upsertEventList,
} from "../../../src/lib/event-query-cache";

const baseEvent: EventResult = {
  finish_date: "2099-05-05T18:00:00.000Z",
  id: "event-1",
  name: "Sessão Marcada",
  slug: "sessao-marcada",
  start_date: "2099-05-03T04:00:00.000Z",
  status: "active",
};

describe("event query cache helpers", () => {
  it("upserts new events at the start of a list", () => {
    const otherEvent = { ...baseEvent, id: "event-2", slug: "other" };

    expect(upsertEventList([otherEvent], baseEvent)).toEqual([
      baseEvent,
      otherEvent,
    ]);
  });

  it("replaces existing events without duplicating them", () => {
    const archivedEvent = archiveEventValue(baseEvent);

    expect(upsertEventList([baseEvent], archivedEvent)).toEqual([
      archivedEvent,
    ]);
    expect(updateEventInList([baseEvent], archivedEvent)).toEqual([
      archivedEvent,
    ]);
  });

  it("removes deleted events from a list", () => {
    const otherEvent = { ...baseEvent, id: "event-2", slug: "other" };

    expect(removeEventFromList([baseEvent, otherEvent], baseEvent.id)).toEqual([
      otherEvent,
    ]);
  });
});
