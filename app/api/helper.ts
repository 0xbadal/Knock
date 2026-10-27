import { FieldErrors } from "@/components/types/interfaces";
import { readNextPath } from "./_handlers/auth-handlers";

type ErrorPayload = {
    error?: unknown;
    message?: string;
    formErrors?: unknown;
};

// The API replies with either `{ error: "..." }` or a zod `flattenError()`
// object (`{ formErrors, fieldErrors }`). Reduce either to a render-safe string.
export function toErrorMessage(payload: unknown, fallback: string): string {
    if (!payload || typeof payload !== "object") return fallback;

    const { error, message, formErrors } = payload as ErrorPayload;
    // Form-level refinement messages are more specific than the generic
    // "Please check the required fields" string, so prefer them.
    if (Array.isArray(formErrors) && typeof formErrors[0] === "string" && formErrors[0]) {
        return formErrors[0];
    }
    if (typeof error === "string" && error) return error;
    if (typeof message === "string" && message) return message;

    if (error && typeof error === "object") {
        const obj = error as Record<string, unknown>;

        // Flat `{ field: "message" }` shape.
        const firstMessage = Object.values(obj).find(
            (value): value is string => typeof value === "string" && value.length > 0
        );
        if (firstMessage) return firstMessage;

        // zod `flattenError()` shape.
        const { formErrors, fieldErrors } = obj as {
            formErrors?: string[];
            fieldErrors?: Record<string, string[]>;
        };
        if (formErrors?.[0]) return formErrors[0];
        const firstFieldError = fieldErrors && Object.values(fieldErrors)[0]?.[0];
        if (firstFieldError) return firstFieldError;
    }

    return fallback;
}

export async function readPayload(response: Response): Promise<unknown> {
    return response.json().catch(() => null);
}

// Per-field messages, keyed by input `name`. Accepts the preferred
// `{ fields: { email: "..." } }`, a flat `{ error: { email: "..." } }`, or a
// raw zod `{ error: { fieldErrors: { email: ["..."] } } }`.
export function readFieldErrors(payload: unknown): FieldErrors | undefined {
    if (!payload || typeof payload !== "object") return undefined;

    const raw = (payload as { fields?: unknown }).fields
        ?? (payload as { error?: unknown }).error;
    if (!raw || typeof raw !== "object") return undefined;

    const out: FieldErrors = {};
    for (const [field, value] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof value === "string" && value) out[field] = value;
        else if (Array.isArray(value) && typeof value[0] === "string") out[field] = value[0];
    }

    return Object.keys(out).length ? out : undefined;
}

export function buildInviteLink(room: string): string {
    const path = `/invite/${encodeURIComponent(room)}`;
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
}

// ── Safe-next guard ──────────────────────────────────────────────
export function isSafeNext(next: string): boolean {
  return next.startsWith("/") && !next.startsWith("//");
}

export function loginPathForCurrentPage(): string {
  const next = readNextPath() ?? window.location.pathname + window.location.search;
  if (!next || next === "/login" || !isSafeNext(next)) return "/login";
  return `/login?next=${encodeURIComponent(next)}`;
}
