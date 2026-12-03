import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { siteContent } from '@/content/site';
import { Chat } from './Chat';

const ENDPOINT = 'https://api.test/chat';
const { chat } = siteContent;

function stubFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Chat', () => {
  it('renders its heading at level 2, below the page h1', () => {
    render(<Chat endpoint={ENDPOINT} />);
    expect(screen.getByRole('heading', { level: 2, name: chat.heading })).toBeInTheDocument();
  });

  it('shows the avatar and the greeting before anyone types', () => {
    render(<Chat endpoint={ENDPOINT} />);
    expect(screen.getByAltText(chat.avatar.alt)).toBeInTheDocument();
    expect(within(screen.getByRole('log')).getByText(chat.greeting)).toBeInTheDocument();
  });

  it('exposes the chat anchor id for the e2e locator', () => {
    const { container } = render(<Chat endpoint={ENDPOINT} />);
    expect(container.querySelector('#chat')).not.toBeNull();
  });

  it('sends a typed question and shows the answer', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch({ answer: 'He builds data pipelines.' });
    render(<Chat endpoint={ENDPOINT} />);

    await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'What does he do?');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    const log = screen.getByRole('log');
    expect(await within(log).findByText('He builds data pipelines.')).toBeInTheDocument();
    expect(within(log).getByText('What does he do?')).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ message: 'What does he do?' });
    expect(screen.getByRole('textbox', { name: 'Your question' })).toHaveValue('');
  });

  it('sends a suggested question on click, then hides the suggestions', async () => {
    const user = userEvent.setup();
    stubFetch({ answer: 'An answer.' });
    render(<Chat endpoint={ENDPOINT} />);

    await user.click(screen.getByRole('button', { name: chat.suggestions[0] }));

    expect(await screen.findByText('An answer.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Suggested questions' })).toBeNull();
  });

  it("shows the backend's error message as a reply", async () => {
    const user = userEvent.setup();
    stubFetch({ error: 'The chatbot is taking a break right now.' }, 503);
    render(<Chat endpoint={ENDPOINT} />);

    await user.type(screen.getByRole('textbox', { name: 'Your question' }), 'hi{Enter}');

    expect(
      await within(screen.getByRole('log')).findByText('The chatbot is taking a break right now.'),
    ).toBeInTheDocument();
  });

  it('does not send a blank message', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch({ answer: 'unused' });
    render(<Chat endpoint={ENDPOINT} />);

    await user.type(screen.getByRole('textbox', { name: 'Your question' }), '   {Enter}');

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('disables input and hides suggestions when no endpoint is configured', () => {
    render(<Chat endpoint="" />);

    expect(screen.getByRole('textbox', { name: 'Your question' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(screen.queryByRole('list', { name: 'Suggested questions' })).toBeNull();
    expect(screen.getByText(chat.offline, { selector: 'span' })).toBeInTheDocument();
  });
});
