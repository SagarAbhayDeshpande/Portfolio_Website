import { describe, it, expect, vi } from 'vitest';
import { askChatbot, CHAT_ERRORS } from './chat';

const ENDPOINT = 'https://api.test/chat';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('askChatbot', () => {
  it('posts the message as JSON and returns the answer', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { answer: '  Hello.  ' }));

    const result = await askChatbot(ENDPOINT, 'Who are you?', fetchImpl);

    expect(result).toEqual({ ok: true, answer: 'Hello.' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(ENDPOINT);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ message: 'Who are you?' });
  });

  it("passes the backend's own error message through", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse(503, { error: 'The chatbot is taking a break right now.' }));

    expect(await askChatbot(ENDPOINT, 'hi', fetchImpl)).toEqual({
      ok: false,
      error: 'The chatbot is taking a break right now.',
    });
  });

  it("maps API Gateway's bodyless 429 to the throttle message", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('Too Many Requests', { status: 429 }));

    expect(await askChatbot(ENDPOINT, 'hi', fetchImpl)).toEqual({
      ok: false,
      error: CHAT_ERRORS.throttled,
    });
  });

  it('treats a 200 without an answer as an error', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { answer: '' }));

    expect(await askChatbot(ENDPOINT, 'hi', fetchImpl)).toEqual({
      ok: false,
      error: CHAT_ERRORS.generic,
    });
  });

  it('reports a network failure', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    expect(await askChatbot(ENDPOINT, 'hi', fetchImpl)).toEqual({
      ok: false,
      error: CHAT_ERRORS.network,
    });
  });

  it('reports a timeout', async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError'));

    expect(await askChatbot(ENDPOINT, 'hi', fetchImpl)).toEqual({
      ok: false,
      error: CHAT_ERRORS.timeout,
    });
  });
});
