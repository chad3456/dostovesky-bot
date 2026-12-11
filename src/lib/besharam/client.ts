// Browser helpers for Besharam: a private player token (no sign-up), the
// remembered name, and a small fetch wrapper for the rooms API.

import type { Action, View } from "./game";
import { TOKEN_HEADER } from "./api-header";

const TOKEN_KEY = "besharam:token";
const NAME_KEY = "besharam:name";

let memoryToken = "";

function randomToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** This browser's player token. It is the only key to your seat, so it never leaves this device except to our API. */
export function playerToken(): string {
  try {
    const saved = localStorage.getItem(TOKEN_KEY);
    if (saved && /^[A-Za-z0-9_-]{16,64}$/.test(saved)) return saved;
    const t = randomToken();
    localStorage.setItem(TOKEN_KEY, t);
    return t;
  } catch {
    // Private mode or blocked storage: keep a token for this tab only.
    memoryToken ||= randomToken();
    return memoryToken;
  }
}

export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name.trim().slice(0, 24));
  } catch {
    /* fine: we'll ask again next time */
  }
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", [TOKEN_HEADER]: playerToken(), ...(init.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "Something went wrong. Try again.", res.status);
  return data as T;
}

export interface PublicRoom {
  code: string;
  name: string;
  phase: string;
  players: number;
  humans: number;
}

export const besharamApi = {
  list: () => call<{ rooms: PublicRoom[] }>("/api/besharam/rooms"),
  create: (body: { name: string; playerName: string; isPublic: boolean; target: number; bots: string[] }) =>
    call<{ code: string; view: View }>("/api/besharam/rooms", { method: "POST", body: JSON.stringify(body) }),
  get: (code: string, signal?: AbortSignal) => call<{ view: View }>(`/api/besharam/rooms/${code}`, { signal }),
  join: (code: string, name: string) =>
    call<{ view: View }>(`/api/besharam/rooms/${code}`, { method: "POST", body: JSON.stringify({ join: { name } }) }),
  act: (code: string, action: Action) =>
    call<{ view: View }>(`/api/besharam/rooms/${code}`, { method: "POST", body: JSON.stringify({ action }) }),
};
