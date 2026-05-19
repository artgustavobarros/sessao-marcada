const APP_NAME = "Sessão Marcada";
const DEFAULT_PAGE_TITLE = "Agendador de grupo";
const DEFAULT_DESCRIPTION =
  "Crie eventos, compartilhe links e encontre o melhor horário para todo mundo.";
const LEADING_SLASHES = /^\/+/;
const TRAILING_SLASHES = /\/+$/;

export interface RouteMetadataInput {
  description: string;
  path: string;
  title?: string;
}

export interface RouteMetadata {
  canonicalUrl: string;
  description: string;
  title: string;
}

export const routeMetadata = {
  createEvent: {
    description:
      "Crie um evento no Sessão Marcada e gere um link para coletar disponibilidade.",
    path: "/events/new",
    title: "Novo evento",
  },
  eventDetail(eventName?: string) {
    return {
      description: eventName
        ? `Compartilhe sua disponibilidade para ${eventName} no Sessão Marcada.`
        : "Veja o evento e compartilhe sua disponibilidade no Sessão Marcada.",
      path: "",
      title: eventName ?? "Evento",
    };
  },
  events: {
    description:
      "Veja seus eventos no Sessão Marcada e acompanhe links de disponibilidade.",
    path: "/events",
    title: "Eventos",
  },
  home: {
    description:
      "Encontre o melhor horário para todo mundo com eventos compartilháveis.",
    path: "/",
    title: DEFAULT_PAGE_TITLE,
  },
} satisfies Record<
  string,
  RouteMetadataInput | ((name?: string) => RouteMetadataInput)
>;

export function buildCanonicalUrl(baseUrl: string, path: string): string {
  const cleanBaseUrl = baseUrl.replace(TRAILING_SLASHES, "");
  const cleanPath = path ? `/${path.replace(LEADING_SLASHES, "")}` : "";

  if (!cleanPath || cleanPath === "/") {
    return `${cleanBaseUrl}/`;
  }

  return `${cleanBaseUrl}${cleanPath}`;
}

export function formatMetadataTitle(title?: string): string {
  if (!title) {
    return `${APP_NAME} | ${DEFAULT_PAGE_TITLE}`;
  }

  return title === DEFAULT_PAGE_TITLE
    ? `${APP_NAME} | ${title}`
    : `${title} | ${APP_NAME}`;
}

export function buildRouteMetadata(
  baseUrl: string,
  input: RouteMetadataInput
): RouteMetadata {
  return {
    canonicalUrl: buildCanonicalUrl(baseUrl, input.path),
    description: input.description || DEFAULT_DESCRIPTION,
    title: formatMetadataTitle(input.title),
  };
}

function ensureHeadElement<T extends HTMLElement>(
  selector: string,
  createElement: () => T
): T {
  const matches = Array.from(document.head.querySelectorAll<T>(selector));
  const element = matches[0] ?? createElement();

  for (const duplicate of matches.slice(1)) {
    duplicate.remove();
  }

  if (!element.parentElement) {
    document.head.appendChild(element);
  }

  return element;
}

function setMetaByName(name: string, content: string) {
  const element = ensureHeadElement(`meta[name="${name}"]`, () => {
    const meta = document.createElement("meta");
    meta.setAttribute("name", name);
    return meta;
  });

  element.setAttribute("content", content);
}

function setMetaByProperty(property: string, content: string) {
  const element = ensureHeadElement(`meta[property="${property}"]`, () => {
    const meta = document.createElement("meta");
    meta.setAttribute("property", property);
    return meta;
  });

  element.setAttribute("content", content);
}

function setCanonicalUrl(url: string) {
  const element = ensureHeadElement('link[rel="canonical"]', () => {
    const link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    return link;
  });

  element.setAttribute("href", url);
}

export function applyRouteMetadata(baseUrl: string, input: RouteMetadataInput) {
  const metadata = buildRouteMetadata(baseUrl, input);

  document.title = metadata.title;
  setCanonicalUrl(metadata.canonicalUrl);
  setMetaByName("description", metadata.description);
  setMetaByName("twitter:card", "summary");
  setMetaByName("twitter:title", metadata.title);
  setMetaByName("twitter:description", metadata.description);
  setMetaByProperty("og:description", metadata.description);
  setMetaByProperty("og:locale", "pt_BR");
  setMetaByProperty("og:site_name", APP_NAME);
  setMetaByProperty("og:title", metadata.title);
  setMetaByProperty("og:type", "website");
  setMetaByProperty("og:url", metadata.canonicalUrl);
}
