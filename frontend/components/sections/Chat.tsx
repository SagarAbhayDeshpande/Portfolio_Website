'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { siteContent } from '@/content/site';
import { Section } from '@/components/ui/Section';
import { askChatbot, CHAT_API_URL, MAX_MESSAGE_LENGTH } from '@/lib/chat';

type Message = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  /** An error reply: shown in the assistant's column, styled apart. */
  error?: boolean;
};

/** Counter appears once the draft is this close to the limit. */
const COUNTER_THRESHOLD = 50;

type ChatProps = {
  /** Defaults to the build-time NEXT_PUBLIC_CHAT_API_URL. Tests pass their own. */
  endpoint?: string;
};

export function Chat({ endpoint = CHAT_API_URL }: ChatProps) {
  const { identity, chat } = siteContent;
  const online = endpoint.trim() !== '';

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const nextId = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);

  // Keep the newest message in view. Set directly rather than scrollIntoView,
  // which would also scroll the page.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, pending]);

  function append(message: Omit<Message, 'id'>) {
    const id = nextId.current++;
    setMessages((current) => [...current, { ...message, id }]);
  }

  async function send(raw: string) {
    const text = raw.trim();
    if (!online || pending || text === '') return;

    append({ role: 'user', text });
    setDraft('');
    setPending(true);

    const result = await askChatbot(endpoint, text);
    append(
      result.ok
        ? { role: 'assistant', text: result.answer }
        : { role: 'assistant', text: result.error, error: true },
    );
    setPending(false);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  const showSuggestions = online && messages.length === 0;
  const remaining = MAX_MESSAGE_LENGTH - draft.length;

  return (
    <Section id="chat" className="py-20 md:py-24">
      <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
        {chat.heading}
      </h2>
      {/* Not text-muted: it sits on the bright top of the background photo. */}
      <p className="mt-3 max-w-prose text-text/80">{chat.intro}</p>

      {/* grid-cols-1 is load-bearing: the implicit auto track would grow to the
          bubbles' max-content width on mobile and clip the conversation. */}
      <div className="mt-8 grid grid-cols-1 overflow-hidden rounded-sm border border-line bg-surface/80 backdrop-blur md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        {/* The avatar never sets the row height: the conversation does. */}
        <div className="relative h-56 border-b border-line md:h-auto md:border-b-0 md:border-r">
          <Image
            src={chat.avatar.src}
            alt={chat.avatar.alt}
            width={chat.avatar.width}
            height={chat.avatar.height}
            sizes="(min-width: 768px) 40vw, 100vw"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent px-5 pb-4 pt-12">
            <p className="font-display text-lg font-semibold">{identity.name}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted">
              <span
                aria-hidden="true"
                className={`size-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-muted'}`}
              />
              {online ? 'AI assistant · online' : 'AI assistant · offline'}
            </p>
          </div>
        </div>

        <div className="flex h-[30rem] flex-col md:h-[34rem]">
          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            aria-label="Conversation"
            className="flex flex-1 flex-col gap-3 overflow-y-auto p-5 md:p-6"
          >
            <Bubble role="assistant" text={chat.greeting} />
            {messages.map((message) => (
              <Bubble key={message.id} {...message} />
            ))}
            {pending && <Typing />}
          </div>

          {showSuggestions && (
            <ul aria-label="Suggested questions" className="flex flex-wrap gap-2 px-5 pb-4 md:px-6">
              {chat.suggestions.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => void send(suggestion)}
                    className="rounded-full border border-line px-3 py-1.5 text-left text-sm text-muted transition-colors hover:border-accent hover:text-text"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={onSubmit} className="border-t border-line p-4">
            <div className="flex items-center gap-2">
              <label htmlFor="chat-input" className="sr-only">
                Your question
              </label>
              <input
                id="chat-input"
                type="text"
                autoComplete="off"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={!online}
                placeholder="Ask a question…"
                aria-describedby="chat-note"
                className="min-w-0 flex-1 rounded-sm border border-line bg-ink/60 px-4 py-2.5 text-text placeholder:text-muted disabled:cursor-not-allowed"
              />
              <button
                type="submit"
                disabled={!online || pending || draft.trim() === ''}
                className="rounded-sm bg-accent px-4 py-2.5 font-semibold text-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
              >
                Send
              </button>
            </div>
            <p id="chat-note" className="mt-2 flex justify-between gap-4 text-xs text-muted">
              <span>{online ? chat.disclaimer : chat.offline}</span>
              {remaining <= COUNTER_THRESHOLD && (
                <span aria-live="polite">{remaining} characters left</span>
              )}
            </p>
          </form>
        </div>
      </div>
    </Section>
  );
}

function Bubble({ role, text, error }: Omit<Message, 'id'>) {
  const isUser = role === 'user';
  const tone = isUser
    ? 'self-end rounded-br-sm bg-accent text-ink'
    : error
      ? 'self-start rounded-bl-sm border border-dashed border-line text-muted'
      : 'self-start rounded-bl-sm border border-line bg-ink/60';

  return (
    <p className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-2.5 leading-relaxed ${tone}`}>
      <span className="sr-only">{isUser ? 'You: ' : 'Assistant: '}</span>
      {text}
    </p>
  );
}

function Typing() {
  return (
    <p className="flex gap-1 self-start rounded-lg rounded-bl-sm border border-line bg-ink/60 px-4 py-3.5">
      <span className="sr-only">Assistant is typing</span>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          style={{ animationDelay: `${delay}ms` }}
          className="size-1.5 animate-bounce rounded-full bg-muted"
        />
      ))}
    </p>
  );
}
