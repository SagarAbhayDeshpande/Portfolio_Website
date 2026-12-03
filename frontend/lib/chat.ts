/** Client for the chat Lambda (backend/scripts/lambda_function.py).
 *  Contract: POST {"message": string} -> 200 {"answer": string}, or a 4xx/5xx
 *  with {"error": string}. Each request is one standalone question; the
 *  backend keeps no conversation history. */

/** Set at build time. Next inlines NEXT_PUBLIC_* into the static bundle, so a
 *  change needs a rebuild. Locally, put it in frontend/.env.local. Empty means
 *  the chat renders but cannot send. */
export const CHAT_API_URL = process.env.NEXT_PUBLIC_CHAT_API_URL ?? '';

/** Mirrors MAX_MESSAGE_LENGTH in the Lambda, so the limit is enforced before
 *  the request instead of after a round trip. */
export const MAX_MESSAGE_LENGTH = 500;

/** API Gateway gives up at 29s; stop waiting just after it. */
const TIMEOUT_MS = 30_000;

export const CHAT_ERRORS = {
  network: "I couldn't connect. Check your connection and try again.",
  timeout: 'That took too long. Please try again.',
  // API Gateway's own 429, which carries no {"error"} body of ours.
  throttled: "I'm getting a lot of questions right now. Please try again in a moment.",
  generic: 'Something went wrong on my end. Please try again.',
} as const;

export type ChatResult = { ok: true; answer: string } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function askChatbot(
  endpoint: string,
  message: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ChatResult> {
  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
      signal:
        typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(TIMEOUT_MS) : undefined,
    });
  } catch (error) {
    // Checked by name: a DOMException is not an Error instance everywhere.
    const timedOut = (error as { name?: unknown } | null)?.name === 'TimeoutError';
    return { ok: false, error: timedOut ? CHAT_ERRORS.timeout : CHAT_ERRORS.network };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Not JSON: an API Gateway or CloudFront error page. Handled below.
  }

  if (response.ok && isRecord(body) && typeof body.answer === 'string' && body.answer.trim()) {
    return { ok: true, answer: body.answer.trim() };
  }
  if (isRecord(body) && typeof body.error === 'string' && body.error.trim()) {
    return { ok: false, error: body.error };
  }
  if (response.status === 429) return { ok: false, error: CHAT_ERRORS.throttled };
  return { ok: false, error: CHAT_ERRORS.generic };
}
