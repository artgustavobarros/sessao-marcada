export interface ApiErrorMessageEntry {
  message?: string;
}

export interface ApiErrorShape {
  body?: unknown;
  status: number;
}

export class ApiError extends Error implements ApiErrorShape {
  body?: unknown;
  status: number;

  constructor(status: number, body?: unknown, message = "API request failed") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function getMessageString(body: unknown): string | undefined {
  if (
    body &&
    typeof body === "object" &&
    "message" in body &&
    typeof body.message === "string"
  ) {
    return body.message;
  }
}

function getMessageEntries(body: unknown): ApiErrorMessageEntry[] {
  if (
    body &&
    typeof body === "object" &&
    "message" in body &&
    Array.isArray(body.message)
  ) {
    return body.message.filter(
      (entry): entry is ApiErrorMessageEntry =>
        Boolean(entry) && typeof entry === "object"
    );
  }

  return [];
}

export function getApiErrorPayload(error: unknown): ApiErrorShape | null {
  if (isApiError(error)) {
    return {
      status: error.status,
      body: error.body,
    };
  }

  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    const body = "body" in error ? error.body : undefined;

    return {
      status: error.status,
      body,
    };
  }

  return null;
}

export function getAuthApiErrorMessage(
  action: "signup" | "login" | "update-profile",
  status: number
): string | undefined {
  if (action === "signup") {
    if (status === 409) {
      return "Este e-mail já está em uso.";
    }
    if (status === 422) {
      return "Os dados informados são inválidos.";
    }
  }
  if (action === "login") {
    if (status === 401) {
      return "E-mail ou senha incorretos.";
    }
    if (status === 422) {
      return "Os dados informados são inválidos.";
    }
  }
  if (action === "update-profile") {
    if (status === 409) {
      return "Este e-mail já está em uso.";
    }
    if (status === 404) {
      return "Usuário não encontrado.";
    }
    if (status === 422) {
      return "Os dados informados são inválidos.";
    }
  }
}

type ApiErrorAction =
  | "archive-event"
  | "create-event"
  | "delete-event"
  | "invite";

function getInviteErrorMessage(status: number): string | undefined {
  if (status === 404) {
    return "Evento não encontrado.";
  }

  if (status === 409) {
    return "Este evento não está ativo ou o nome do participante já está em uso.";
  }

  if (status === 422) {
    return "Os dados enviados são inválidos.";
  }
}

function getCreateEventErrorMessage(status: number): string | undefined {
  if (status === 422) {
    return "Os dados do evento são inválidos.";
  }
}

function getArchiveEventErrorMessage(
  status: number,
  body: unknown
): string | undefined {
  if (status === 404) {
    return "Evento não encontrado.";
  }

  if (status === 401 || status === 403) {
    return "Senha incorreta.";
  }

  if (status === 422) {
    return "Não foi possível arquivar o evento com os dados informados.";
  }

  const message = getMessageString(body)?.toLowerCase();
  const entries = getMessageEntries(body)
    .map((entry) => entry.message?.toLowerCase() ?? "")
    .filter(Boolean);

  if (
    status === 409 ||
    message?.includes("password") ||
    entries.some((entry) => entry.includes("password"))
  ) {
    return "Senha incorreta.";
  }
}

function getDeleteEventErrorMessage(
  status: number,
  body: unknown
): string | undefined {
  if (status === 404) {
    return "Evento não encontrado.";
  }

  const message = getMessageString(body)?.toLowerCase();
  const entries = getMessageEntries(body)
    .map((entry) => entry.message?.toLowerCase() ?? "")
    .filter(Boolean);
  const hasPasswordError =
    message?.includes("password") ||
    entries.some((entry) => entry.includes("password"));

  if (status === 401 || status === 403 || hasPasswordError) {
    return "Senha incorreta.";
  }

  if (status === 409) {
    return "Somente eventos arquivados podem ser excluídos.";
  }

  if (status === 422) {
    return "Não foi possível excluir o evento com os dados informados.";
  }
}

function getKnownApiErrorMessage(
  action: ApiErrorAction,
  status: number,
  body: unknown
): string | undefined {
  if (action === "invite") {
    return getInviteErrorMessage(status);
  }

  if (action === "create-event") {
    return getCreateEventErrorMessage(status);
  }

  if (action === "delete-event") {
    return getDeleteEventErrorMessage(status, body);
  }

  return getArchiveEventErrorMessage(status, body);
}

export function getLocalizedApiErrorMessage(
  error: unknown,
  action: ApiErrorAction,
  fallback: string
): string {
  const payload = getApiErrorPayload(error);

  if (!payload) {
    return fallback;
  }

  return (
    getKnownApiErrorMessage(action, payload.status, payload.body) ?? fallback
  );
}
