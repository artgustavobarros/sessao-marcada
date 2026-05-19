import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
} from "axios";
import { env } from "@/env";
import { ApiError } from "@/lib/api-errors";
import type { EventDateTimeOptionInput } from "@/lib/event-timezone";

const TRAILING_SLASH = /\/$/;

export interface EventResult {
  date_time_options: EventDateTimeOption[];
  finish_date: string;
  id: string;
  name: string;
  participants_count: number;
  slug: string;
  start_date: string;
  status: "active" | "finished" | "archived";
}

export interface EventDateTimeOption {
  date: string;
  slot_end_at: string;
  slot_start_at: string;
  startHour: number;
}

export type BestDateTier = "perfect_match" | "day_and_hour" | "day_only";

export interface BestDateResult {
  count: number;
  date: string;
  participants: string[];
  startHour: number | null;
  tier: BestDateTier;
  totalParticipants: number;
}

export interface UserResult {
  email: string;
  id: string;
  name: string;
  role: "super_admin" | "admin" | "guest";
}

export interface AuthResult {
  user: UserResult;
}

export interface UpdateUserInput {
  email?: string;
  name?: string;
  password?: string;
}

export interface SignUpInput {
  confirmationPassword: string;
  email: string;
  name?: string;
  password: string;
}

export interface ChangePasswordInput {
  confirmPassword: string;
  currentPassword: string;
  newPassword: string;
}

const apiClient = axios.create({
  baseURL: env.VITE_API_URL.replace(TRAILING_SLASH, ""),
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

declare module "axios" {
  interface AxiosRequestConfig {
    _retryAfterRefresh?: boolean;
    _skipAuthRefresh?: boolean;
  }
}

const AUTH_REFRESH_EXCLUDED_PATHS = new Set([
  "/auth/login",
  "/auth/logout",
  "/auth/refresh",
]);

function getRequestPath(config: AxiosRequestConfig): string {
  const url = config.url ?? "";

  try {
    return new URL(url, config.baseURL).pathname;
  } catch {
    return url;
  }
}

function isRefreshEligible(config: AxiosRequestConfig | undefined): boolean {
  if (!config || config._retryAfterRefresh || config._skipAuthRefresh) {
    return false;
  }

  return !AUTH_REFRESH_EXCLUDED_PATHS.has(getRequestPath(config));
}

export function setupAuthRefreshInterceptor(client: AxiosInstance): void {
  let refreshRequest: Promise<AxiosResponse<AuthResult>> | null = null;

  client.interceptors.response.use(undefined, async (error) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      throw error;
    }

    const originalRequest = error.config;
    if (!(originalRequest && isRefreshEligible(originalRequest))) {
      throw error;
    }

    originalRequest._retryAfterRefresh = true;

    refreshRequest ??= client
      .request<AuthResult>({
        method: "POST",
        url: "/auth/refresh",
        _skipAuthRefresh: true,
      })
      .finally(() => {
        refreshRequest = null;
      });

    try {
      await refreshRequest;
    } catch {
      throw error;
    }

    return client.request(originalRequest);
  });
}

setupAuthRefreshInterceptor(apiClient);

function toApiError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    throw new ApiError(
      error.response?.status ?? 0,
      error.response?.data,
      error.response?.statusText || error.message || "API request failed"
    );
  }

  throw error;
}

async function apiFetch<T>(
  path: string,
  config?: AxiosRequestConfig
): Promise<T> {
  try {
    const res = await apiClient.request<T>({
      url: path,
      ...config,
    });
    return res.data;
  } catch (error) {
    toApiError(error);
  }
}

export const api = {
  getEvents(): Promise<EventResult[]> {
    return apiFetch<EventResult[]>("/events").catch(
      (err: { status?: number }) => {
        if (err.status === 404) {
          return [];
        }
        throw err;
      }
    );
  },

  getEventBySlug(slug: string): Promise<EventResult> {
    return apiFetch<EventResult>(`/events/slug/${slug}`);
  },

  getEventById(id: string): Promise<EventResult> {
    return apiFetch<EventResult>(`/events/${id}`);
  },

  createEvent(data: {
    date_time_options: EventDateTimeOptionInput[];
    name: string;
  }): Promise<EventResult> {
    return apiFetch<EventResult>("/events", {
      method: "POST",
      data,
    });
  },

  acceptInvite(
    slug: string,
    data: {
      name: string;
      availabilities: { date: string; startHour: number }[];
    }
  ): Promise<{ id: string }> {
    return apiFetch<{ id: string }>(`/events/${slug}/invite`, {
      method: "POST",
      data,
    });
  },

  updateInvite(
    slug: string,
    data: {
      participantId: string;
      availabilities: { date: string; startHour: number }[];
    }
  ): Promise<unknown> {
    return apiFetch(`/events/${slug}/invite`, {
      method: "PUT",
      data,
    });
  },

  archiveEvent(id: string): Promise<unknown> {
    return apiFetch(`/events/${id}/archive`, { method: "PATCH" });
  },

  deleteEvent(id: string): Promise<unknown> {
    return apiFetch(`/events/${id}`, { method: "DELETE" });
  },

  updateEvent(
    id: string,
    data: {
      date_time_options: EventDateTimeOptionInput[];
      name: string;
    }
  ): Promise<EventResult> {
    return apiFetch<EventResult>(`/events/${id}`, {
      method: "PUT",
      data,
    });
  },

  getBestDates(slug: string): Promise<BestDateResult[]> {
    return apiFetch<BestDateResult[]>(`/events/${slug}/best-dates`);
  },

  getUsers(): Promise<UserResult[]> {
    return apiFetch<UserResult[]>("/users");
  },

  updateCurrentUser(data: UpdateUserInput): Promise<UserResult> {
    return apiFetch<UserResult>("/users/me", { method: "PATCH", data });
  },

  promoteToAdmin(userId: string): Promise<UserResult> {
    return apiFetch<UserResult>(`/users/${userId}/promote-to-admin`, {
      method: "POST",
      data: { role: "admin" },
    });
  },

  getCurrentUser(): Promise<AuthResult> {
    return apiFetch<AuthResult>("/users/me");
  },

  login(email: string, password: string): Promise<AuthResult> {
    return apiFetch<AuthResult>("/auth/login", {
      method: "POST",
      data: { email, password },
    });
  },

  signUp(data: SignUpInput): Promise<AuthResult> {
    return apiFetch<AuthResult>("/auth/signup", { method: "POST", data });
  },

  changePassword(data: ChangePasswordInput): Promise<void> {
    return apiFetch<void>("/users/me/password", { method: "PATCH", data });
  },

  refreshToken(): Promise<AuthResult> {
    return apiFetch<AuthResult>("/auth/refresh", { method: "POST" });
  },

  logout(): Promise<void> {
    return apiFetch<void>("/auth/logout", { method: "POST" });
  },
};
