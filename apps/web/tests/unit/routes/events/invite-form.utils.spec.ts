import {
  buildArchiveEventRequest,
  buildDeleteEventRequest,
} from "../../../../src/lib/api";
import {
  ApiError,
  getLocalizedApiErrorMessage,
} from "../../../../src/lib/api-errors";
import {
  buildSchemaValidatedInvitePayload,
  createEventFormSchema,
  eventPasswordFormSchema,
  inviteAvailabilityFormSchema,
} from "../../../../src/lib/event-form-validation";
import {
  buildInvitePayload,
  buildInviteSubmissionStorageKey,
  getInviteDayOptions,
  getInviteErrorMessage,
  hasInviteSubmissionMarker,
  markInviteSubmission,
} from "../../../../src/lib/event-invite-utils";

describe("invite-form utils", () => {
  it("validates event creation with required fields and ordered dates", () => {
    expect(
      createEventFormSchema.safeParse({
        name: "Sessão Marcada",
        dateStart: "2099-05-03",
        dateEnd: "2099-05-05",
      }).success
    ).toBe(true);

    const missing = createEventFormSchema.safeParse({
      name: " ",
      dateStart: "",
      dateEnd: "",
    });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.issues.map((issue) => issue.message)).toEqual([
        "Informe o nome do evento.",
        "Selecione a data inicial.",
        "Selecione a data final.",
      ]);
    }

    const inverted = createEventFormSchema.safeParse({
      name: "Sessão Marcada",
      dateStart: "2099-05-05",
      dateEnd: "2099-05-03",
    });
    expect(inverted.success).toBe(false);
    if (!inverted.success) {
      expect(inverted.error.issues[0]).toMatchObject({
        message: "Data final deve ser após a inicial.",
        path: ["dateEnd"],
      });
    }
  });

  it("validates invite availability and builds a trimmed sorted payload", () => {
    expect(
      inviteAvailabilityFormSchema.safeParse({
        name: "",
        selectedHoursByDate: {},
      }).success
    ).toBe(false);

    expect(
      buildSchemaValidatedInvitePayload({
        name: "  Arthur Silva  ",
        selectedHoursByDate: {
          "2099-05-05": "17",
          "2099-05-03": "4",
        },
      })
    ).toEqual({
      name: "Arthur Silva",
      availabilities: [
        { date: "2099-05-03", startHour: 4 },
        { date: "2099-05-05", startHour: 17 },
      ],
    });
  });

  it("validates organizer password forms", () => {
    expect(
      eventPasswordFormSchema.safeParse({ password: "secret" }).success
    ).toBe(true);

    const result = eventPasswordFormSchema.safeParse({ password: " " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        "Informe a senha do organizador."
      );
    }
  });

  it("derives one-hour options for first, middle, and final event days", () => {
    expect(
      getInviteDayOptions(
        "2099-05-03T04:00:00.000Z",
        "2099-05-05T18:00:00.000Z"
      )
    ).toEqual([
      {
        date: "2099-05-03",
        label: "03/05/2099",
        hourOptions: Array.from({ length: 20 }, (_, index) => ({
          startHour: index + 4,
          label: `${String(index + 4).padStart(2, "0")}:00 - ${String(
            (index + 5) % 24
          ).padStart(2, "0")}:00`,
        })),
      },
      {
        date: "2099-05-04",
        label: "04/05/2099",
        hourOptions: Array.from({ length: 24 }, (_, index) => ({
          startHour: index,
          label: `${String(index).padStart(2, "0")}:00 - ${String(
            (index + 1) % 24
          ).padStart(2, "0")}:00`,
        })),
      },
      {
        date: "2099-05-05",
        label: "05/05/2099",
        hourOptions: Array.from({ length: 18 }, (_, index) => ({
          startHour: index,
          label: `${String(index).padStart(2, "0")}:00 - ${String(
            (index + 1) % 24
          ).padStart(2, "0")}:00`,
        })),
      },
    ]);
  });

  it("builds a sorted invite payload from the selected day/hour map", () => {
    expect(
      buildInvitePayload("Arthur Silva", {
        "2099-05-05": "17",
        "2099-05-03": "4",
      })
    ).toEqual({
      name: "Arthur Silva",
      availabilities: [
        { date: "2099-05-03", startHour: 4 },
        { date: "2099-05-05", startHour: 17 },
      ],
    });
  });

  it("builds event-scoped invite submission storage keys", () => {
    expect(
      buildInviteSubmissionStorageKey({
        slug: "planning-session",
        name: "Sessão Marcada",
      })
    ).toBe("sessao-marcada:invite-submitted:planning-session:sessao-marcada");

    expect(
      buildInviteSubmissionStorageKey({
        slug: "planning-session-copy",
        name: "Sessão Marcada",
      })
    ).toBe(
      "sessao-marcada:invite-submitted:planning-session-copy:sessao-marcada"
    );
  });

  it("reads and writes invite submission markers without crossing events", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    const event = { slug: "planning-session", name: "Sessão Marcada" };
    const sameNameDifferentEvent = {
      slug: "planning-session-copy",
      name: "Sessão Marcada",
    };

    expect(hasInviteSubmissionMarker(event, storage)).toBe(false);

    markInviteSubmission(event, storage);

    expect(hasInviteSubmissionMarker(event, storage)).toBe(true);
    expect(hasInviteSubmissionMarker(sameNameDifferentEvent, storage)).toBe(
      false
    );
  });

  it("tolerates invite submission storage failures", () => {
    const event = { slug: "planning-session", name: "Sessão Marcada" };
    const throwingStorage = {
      getItem: (_key: string) => {
        throw new Error("storage unavailable");
      },
      setItem: (_key: string, _value: string) => {
        throw new Error("storage unavailable");
      },
    };

    expect(hasInviteSubmissionMarker(event, throwingStorage)).toBe(false);
    expect(() => markInviteSubmission(event, throwingStorage)).not.toThrow();
  });

  it("maps API errors to user-facing messages", () => {
    expect(getInviteErrorMessage(new ApiError(404))).toBe(
      "Evento não encontrado."
    );
    expect(
      getInviteErrorMessage(new ApiError(409, { message: "duplicate" }))
    ).toBe(
      "Este evento não está ativo ou o nome do participante já está em uso."
    );
    expect(
      getInviteErrorMessage(new ApiError(422, { message: "bad payload" }))
    ).toBe("Os dados enviados são inválidos.");
    expect(getInviteErrorMessage(new ApiError(500, { message: "boom" }))).toBe(
      "Erro inesperado. Tente novamente."
    );
  });

  it("maps other API actions to localized fallbacks", () => {
    expect(
      getLocalizedApiErrorMessage(
        new ApiError(403, { message: "invalid password" }),
        "archive-event",
        "Erro ao arquivar evento."
      )
    ).toBe("Senha incorreta.");

    expect(
      getLocalizedApiErrorMessage(
        new ApiError(422, { message: [{ message: "bad payload" }] }),
        "create-event",
        "Erro ao criar evento."
      )
    ).toBe("Os dados do evento são inválidos.");

    expect(
      getLocalizedApiErrorMessage(
        new ApiError(500, { message: "framework error" }),
        "create-event",
        "Erro ao criar evento."
      )
    ).toBe("Erro ao criar evento.");
  });

  it("builds archive requests with the documented method and password body", () => {
    expect(buildArchiveEventRequest("secret")).toEqual({
      method: "PATCH",
      body: JSON.stringify({ password: "secret" }),
    });
  });

  it("builds delete requests with the documented method and password body", () => {
    expect(buildDeleteEventRequest("secret")).toEqual({
      method: "DELETE",
      body: JSON.stringify({ password: "secret" }),
    });
  });

  it("maps archive password failures from status and payload variants", () => {
    for (const error of [
      new ApiError(401, { message: "unauthorized" }),
      new ApiError(403, { message: "invalid password" }),
      new ApiError(409, { message: "conflict" }),
      new ApiError(422, { message: [{ message: "password is invalid" }] }),
    ]) {
      expect(
        getLocalizedApiErrorMessage(
          error,
          "archive-event",
          "Erro ao arquivar evento."
        )
      ).toBe("Senha incorreta.");
    }
  });

  it("maps delete event failures without using archive conflict semantics", () => {
    expect(
      getLocalizedApiErrorMessage(
        new ApiError(403, { message: "invalid password" }),
        "delete-event",
        "Erro ao excluir evento."
      )
    ).toBe("Senha incorreta.");

    expect(
      getLocalizedApiErrorMessage(
        new ApiError(422, { message: [{ message: "password is invalid" }] }),
        "delete-event",
        "Erro ao excluir evento."
      )
    ).toBe("Senha incorreta.");

    expect(
      getLocalizedApiErrorMessage(
        new ApiError(409, { message: "event is not archived" }),
        "delete-event",
        "Erro ao excluir evento."
      )
    ).toBe("Somente eventos arquivados podem ser excluídos.");

    expect(
      getLocalizedApiErrorMessage(
        new ApiError(404, { message: "not found" }),
        "delete-event",
        "Erro ao excluir evento."
      )
    ).toBe("Evento não encontrado.");
  });
});
