import { APIError } from "@anthropic-ai/sdk";

export function upstreamErrorPayload(err: unknown): { error: string; status: number } {
  if (err instanceof APIError) {
    const detail =
      err.error && typeof err.error === "object" && err.error !== null && "message" in err.error
        ? String((err.error as { message?: string }).message)
        : undefined;
    const message = [err.message, detail].filter(Boolean).join(" — ") || "Anthropic API-fel";
    return { error: message, status: typeof err.status === "number" ? err.status : 502 };
  }
  if (err instanceof Error) {
    return { error: err.message, status: 502 };
  }
  return { error: String(err), status: 502 };
}
