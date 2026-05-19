export class AcceptEventInviteEventNotFoundError extends Error {
  constructor() {
    super("Event not found");
    this.name = "AcceptEventInviteEventNotFoundError";
  }
}

export class AcceptEventInviteEventNotActiveError extends Error {
  constructor() {
    super("This event is not active");
    this.name = "AcceptEventInviteEventNotActiveError";
  }
}

export class DuplicateEventParticipantNameError extends Error {
  constructor() {
    super("A participant with this name already exists for this event");
    this.name = "DuplicateEventParticipantNameError";
  }
}
