import type { RegisterState } from "./types";

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export type RegisterResponse = RegisterState & {
  version: 1;
  justSeeded: boolean;
};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError("The desk could not reach the register.");
  }
  const text = await response.text();
  const body = text ? (JSON.parse(text) as { error?: string }) : {};
  if (!response.ok) throw new ApiError(body.error || "The register could not save that change.");
  return body as T;
}

export function saveMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : "The register could not save that change.";
}
