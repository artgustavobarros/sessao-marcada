export class UpdateEventInviteNotFoundError extends Error {
  constructor() {
    super("Participant not found for this event");
  }
}

export class UpdateEventInviteNotActiveError extends Error {
  constructor() {
    super("Event is no longer active");
  }
}

export class UpdateEventInviteForbiddenError extends Error {
  constructor() {
    super("Participant does not belong to this user");
  }
}
