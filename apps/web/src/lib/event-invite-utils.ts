import { getLocalizedApiErrorMessage } from "@/lib/api-errors";

export interface InviteDayOption {
  date: string;
  hourOptions: {
    label: string;
    startHour: number;
  }[];
  label: string;
}

export interface InvitePayload {
  availabilities: {
    date: string;
    startHour: number;
  }[];
  name: string;
}

export interface EventInviteStorageIdentity {
  name: string;
  slug: string;
}

type InviteSubmissionStorage = Pick<Storage, "getItem" | "setItem">;

export interface InviteSubmissionRecord {
  participantId: string;
  selectedHoursByDate: Record<string, string>;
  v: 1;
}

export interface InviteSubmissionResult {
  participantId: string | null;
  selectedHoursByDate: Record<string, string> | null;
  submitted: true;
}

const INVITE_SUBMISSION_STORAGE_PREFIX = "sessao-marcada:invite-submitted";
const INVITE_SUBMISSION_STORAGE_VALUE = "1";

function formatDateLabel(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function padHour(hour: number): string {
  return hour.toString().padStart(2, "0");
}

function formatHourRange(startHour: number): string {
  const nextHour = (startHour + 1) % 24;
  return `${padHour(startHour)}:00 - ${padHour(nextHour)}:00`;
}

function createUtcDateAtHour(date: string, hour: number): Date {
  return new Date(`${date}T${padHour(hour)}:00:00.000Z`);
}

export function getInviteDayOptions(
  startDateIso: string,
  finishDateIso: string
): InviteDayOption[] {
  const startDate = new Date(startDateIso);
  const finishDate = new Date(finishDateIso);
  const cursor = new Date(startDate);
  cursor.setUTCHours(0, 0, 0, 0);

  const finalDay = new Date(finishDate);
  finalDay.setUTCHours(0, 0, 0, 0);

  const options: InviteDayOption[] = [];

  while (cursor.getTime() <= finalDay.getTime()) {
    const date = cursor.toISOString().slice(0, 10);
    const hourOptions = Array.from({ length: 24 }, (_, hour) => hour)
      .filter((hour) => {
        const slotStart = createUtcDateAtHour(date, hour);
        const slotEnd = new Date(slotStart.getTime() + 60 * 60 * 1000);

        return (
          slotStart.getTime() >= startDate.getTime() &&
          slotEnd.getTime() <= finishDate.getTime()
        );
      })
      .map((startHour) => ({
        startHour,
        label: formatHourRange(startHour),
      }));

    if (hourOptions.length > 0) {
      options.push({
        date,
        label: formatDateLabel(date),
        hourOptions,
      });
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return options;
}

export function buildInvitePayload(
  name: string,
  selectedHoursByDate: Record<string, string>
): InvitePayload {
  return {
    name,
    availabilities: Object.entries(selectedHoursByDate)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, startHour]) => ({
        date,
        startHour: Number(startHour),
      })),
  };
}

function toStorageSegment(value: string, fallback: string): string {
  const normalized = value
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || fallback;
}

function getLocalStorage(): InviteSubmissionStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return;
  }
}

export function buildInviteSubmissionStorageKey(
  event: EventInviteStorageIdentity
): string {
  const slug = toStorageSegment(event.slug, "event");
  const eventName = toStorageSegment(event.name, "unnamed");

  return `${INVITE_SUBMISSION_STORAGE_PREFIX}:${slug}:${eventName}`;
}

export function getInviteSubmissionRecord(
  event: EventInviteStorageIdentity,
  storage = getLocalStorage()
): InviteSubmissionResult | null {
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(buildInviteSubmissionStorageKey(event));
    if (!raw) {
      return null;
    }
    if (raw === INVITE_SUBMISSION_STORAGE_VALUE) {
      return {
        submitted: true,
        participantId: null,
        selectedHoursByDate: null,
      };
    }
    const parsed = JSON.parse(raw) as InviteSubmissionRecord;
    return {
      submitted: true,
      participantId: parsed.participantId ?? null,
      selectedHoursByDate: parsed.selectedHoursByDate ?? null,
    };
  } catch {
    return null;
  }
}

export function hasInviteSubmissionMarker(
  event: EventInviteStorageIdentity,
  storage = getLocalStorage()
): boolean {
  return getInviteSubmissionRecord(event, storage) !== null;
}

export function markInviteSubmission(
  event: EventInviteStorageIdentity,
  participantId: string,
  selectedHoursByDate: Record<string, string>,
  storage = getLocalStorage()
): void {
  if (!storage) {
    return;
  }

  try {
    const record: InviteSubmissionRecord = {
      v: 1,
      participantId,
      selectedHoursByDate,
    };
    storage.setItem(
      buildInviteSubmissionStorageKey(event),
      JSON.stringify(record)
    );
  } catch {
    // The marker is an advisory UI guard; backend submission already succeeded.
  }
}

export function getInviteErrorMessage(error: unknown): string {
  return getLocalizedApiErrorMessage(
    error,
    "invite",
    "Erro inesperado. Tente novamente."
  );
}
