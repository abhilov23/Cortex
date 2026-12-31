export class CortexError extends Error {
  constructor(
    message: string,
    readonly code: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "CortexError";
  }
}

export class CortexConfigError extends CortexError {
  constructor(message: string) {
    super(message, "CORTEX_CONFIG_ERROR");
    this.name = "CortexConfigError";
  }
}

export class CortexTimeoutError extends CortexError {
  constructor(label: string, timeoutMs: number) {
    super(
      `Operation "${label}" timed out after ${timeoutMs}ms.`,
      "CORTEX_TIMEOUT",
    );
    this.name = "CortexTimeoutError";
  }
}

export class CortexProviderError extends CortexError {
  constructor(provider: string, message: string, cause?: unknown) {
    super(
      `Provider "${provider}" failed: ${message}`,
      "CORTEX_PROVIDER_ERROR",
      { cause },
    );
    this.name = "CORTEX_PROVIDER_ERROR";
  }
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return promise;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new CortexTimeoutError(label, timeoutMs)),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export interface RetryOptions {
  maxRetries?: number;
  backoffMs?: number;
  shouldRetry?: (error: unknown) => boolean;
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxRetries = Math.max(0, Math.floor(options.maxRetries ?? 2));
  const backoffMs = Math.max(0, options.backoffMs ?? 25);
  const shouldRetry = options.shouldRetry ?? (() => true);

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries || !shouldRetry(error)) {
        throw error;
      }
      if (backoffMs > 0) {
        await new Promise((resolve) =>
          setTimeout(resolve, backoffMs * Math.pow(2, attempt)),
        );
      }
    }
  }

  throw lastError;
}

export function safeParseJson<T>(
  raw: string,
): { ok: true; value: T } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Empty JSON payload." };
  }

  // Strip optional markdown code fences returned by LLMs
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return { ok: true, value: JSON.parse(unfenced) as T };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Invalid JSON syntax.",
    };
  }
}

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const API_KEY_RE = /\b(?:sk-[a-zA-Z0-9]{16,}|ghp_[a-zA-Z0-9]{16,}|AKIA[0-9A-Z]{16})\b/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g;

export function redactSensitiveText(text: string): string {
  return text
    .replace(API_KEY_RE, "[REDACTED_KEY]")
    .replace(EMAIL_RE, "[REDACTED_EMAIL]")
    .replace(PHONE_RE, "[REDACTED_PHONE]");
}
