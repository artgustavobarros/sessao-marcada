import {
  buildCanonicalUrl,
  buildRouteMetadata,
  formatMetadataTitle,
  routeMetadata,
} from "../../../src/lib/metadata";

describe("metadata helpers", () => {
  it("formats app and page titles", () => {
    expect(formatMetadataTitle()).toBe("Sessão Marcada | Agendador de grupo");
    expect(formatMetadataTitle("Eventos")).toBe("Eventos | Sessão Marcada");
    expect(formatMetadataTitle("Agendador de grupo")).toBe(
      "Sessão Marcada | Agendador de grupo"
    );
  });

  it("builds canonical URLs from the configured public base URL", () => {
    expect(buildCanonicalUrl("https://sessao-marcada.example", "/")).toBe(
      "https://sessao-marcada.example/"
    );
    expect(
      buildCanonicalUrl("https://sessao-marcada.example/", "/events/new")
    ).toBe("https://sessao-marcada.example/events/new");
    expect(
      buildCanonicalUrl("https://sessao-marcada.example//", "events/reuniao")
    ).toBe("https://sessao-marcada.example/events/reuniao");
  });

  it("builds route metadata for static routes", () => {
    expect(
      buildRouteMetadata(
        "https://sessao-marcada.example",
        routeMetadata.createEvent
      )
    ).toEqual({
      canonicalUrl: "https://sessao-marcada.example/events/new",
      description:
        "Crie um evento no Sessão Marcada e gere um link para coletar disponibilidade.",
      title: "Novo evento | Sessão Marcada",
    });
  });

  it("builds event detail metadata with loaded event names", () => {
    expect(
      buildRouteMetadata("https://sessao-marcada.example", {
        ...routeMetadata.eventDetail("Reunião de Time"),
        path: "/events/reuniao-de-time",
      })
    ).toEqual({
      canonicalUrl: "https://sessao-marcada.example/events/reuniao-de-time",
      description:
        "Compartilhe sua disponibilidade para Reunião de Time no Sessão Marcada.",
      title: "Reunião de Time | Sessão Marcada",
    });
  });
});
