export class AppError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export function toUserFriendlyError(error: unknown, fallback = "Couldn’t complete that action. Please try again."): string {
  if (error instanceof AppError) {
    return error.message;
  }
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code?: unknown }).code);
    if (code === "23505") return "A subject with that name already exists.";
    if (code === "23503") return "The referenced record could not be found.";
    if (code === "22P02" || code === "23514") return "Please check the entered values and try again.";
    if (code === "42501" || code === "PGRST301") return "Your session expired. Please sign in again.";
  }
  return fallback;
}

export function safeLogError(context: string, error: unknown): void {
  const summary =
    error instanceof Error
      ? { name: error.name, message: error.message }
      : { type: typeof error };
  // Intentionally avoid logging raw request bodies, tokens, OTPs, or passwords.
  console.error(`[MarkPilot:${context}]`, summary);
}
