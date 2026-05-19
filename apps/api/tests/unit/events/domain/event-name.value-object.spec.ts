import {
  EventName,
  InvalidEventNameError,
} from "@/events/domain/event-name.value-object";

describe("EventName", () => {
  describe("missing / blank name", () => {
    it("throws when name is undefined", () => {
      expect(() => EventName.create(undefined)).toThrow(InvalidEventNameError);
      expect(() => EventName.create(undefined)).toThrow(
        "Event name is required"
      );
    });

    it("throws when name is null", () => {
      expect(() => EventName.create(null)).toThrow(InvalidEventNameError);
    });

    it("throws when name is empty string", () => {
      expect(() => EventName.create("")).toThrow(InvalidEventNameError);
    });

    it("throws when name is whitespace only", () => {
      expect(() => EventName.create("   ")).toThrow(
        "Event name must not be blank"
      );
    });
  });

  describe("length bounds (after trim)", () => {
    it("throws when trimmed name is 1 character", () => {
      expect(() => EventName.create("a")).toThrow(
        "Event name must be at least 3 characters"
      );
    });

    it("throws when trimmed name is 2 characters", () => {
      expect(() => EventName.create("ab")).toThrow(
        "Event name must be at least 3 characters"
      );
    });

    it("accepts exactly 3 characters", () => {
      const name = EventName.create("abc");
      expect(name.toString()).toBe("abc");
    });

    it("accepts exactly 60 characters", () => {
      const value = "a".repeat(60);
      const name = EventName.create(value);
      expect(name.toString()).toBe(value);
    });

    it("throws when name is 61 characters after trim", () => {
      expect(() => EventName.create("a".repeat(61))).toThrow(
        "Event name must be at most 60 characters"
      );
    });

    it("trims before validating length — leading/trailing spaces do not count", () => {
      const value = `  ${"a".repeat(60)}  `;
      const name = EventName.create(value);
      expect(name.toString()).toBe("a".repeat(60));
    });

    it("trims before validating length — rejects if trimmed result is too long", () => {
      const value = `  ${"a".repeat(61)}  `;
      expect(() => EventName.create(value)).toThrow(
        "Event name must be at most 60 characters"
      );
    });
  });

  describe("valid names", () => {
    it("trims whitespace from name", () => {
      const name = EventName.create("  Event Name  ");
      expect(name.toString()).toBe("Event Name");
    });

    it("accepts a normal event name", () => {
      const name = EventName.create("My Event");
      expect(name.toString()).toBe("My Event");
    });
  });
});
