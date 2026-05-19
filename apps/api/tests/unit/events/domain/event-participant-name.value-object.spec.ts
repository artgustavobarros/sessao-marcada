import {
  EventParticipantName,
  InvalidEventParticipantNameError,
} from "@/events/domain/event-participant-name.value-object";

describe("EventParticipantName", () => {
  it("rejects undefined", () => {
    expect(() => EventParticipantName.create(undefined)).toThrow(
      InvalidEventParticipantNameError
    );
  });

  it("rejects blank names", () => {
    expect(() => EventParticipantName.create("   ")).toThrow(
      "Participant name must not be blank"
    );
  });

  it("rejects names whose slug becomes empty", () => {
    expect(() => EventParticipantName.create("!!!")).toThrow(
      "Participant name is invalid after slugification"
    );
  });

  it("rejects names whose slug is shorter than 3 characters", () => {
    expect(() => EventParticipantName.create("A!")).toThrow(
      "Participant name slug must be at least 3 characters"
    );
  });

  it("rejects names whose slug is longer than 60 characters", () => {
    expect(() => EventParticipantName.create("a".repeat(61))).toThrow(
      "Participant name slug must be at most 60 characters"
    );
  });

  it("returns the trimmed display name and slug", () => {
    const participantName = EventParticipantName.create("  Arthur Silva  ");

    expect(participantName.toString()).toBe("Arthur Silva");
    expect(participantName.toSlug()).toBe("arthur-silva");
  });
});
