import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineLuziaWidget } from '../src/index.ts';
import { installFakeFetch, type FakeFetch } from './support/fake-fetch.ts';
import { visitor } from './support/visitor.ts';

let server: FakeFetch;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  defineLuziaWidget();
  server = installFakeFetch();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

async function replyWith(text: string, question = 'Where can I see your work?') {
  const host = document.createElement('luzia-widget');
  host.setAttribute('endpoint', '/api/luzia');
  host.setAttribute('mode', 'inline');
  document.body.append(host);
  const widget = visitor(host);
  widget.type(question);
  await widget.click('Send');
  const reply = await server.nextReply();
  await reply.push(text);
  await reply.end();
  await vi.advanceTimersByTimeAsync(20_000);
  return { widget, root: host.shadowRoot! };
}

const links = (root: ShadowRoot, selector = '.message[data-role="assistant"] a') =>
  [...root.querySelectorAll<HTMLAnchorElement>(selector)].map((a) => ({
    text: a.textContent,
    href: a.getAttribute('href'),
  }));

describe("links in luzIA's replies", () => {
  it('makes a web address clickable, opening in a new tab, without the sentence punctuation', async () => {
    const { widget, root } = await replyWith('See https://example.com/work, or (https://example.com/cv).');
    expect(links(root)).toEqual([
      { text: 'https://example.com/work', href: 'https://example.com/work' },
      { text: 'https://example.com/cv', href: 'https://example.com/cv' },
    ]);
    const link = root.querySelector('.message[data-role="assistant"] a')!;
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(widget.visibleTranscript().at(-1)?.text).toBe('See https://example.com/work, or (https://example.com/cv).');
  });

  it('shows a markdown link by its text', async () => {
    const { widget, root } = await replyWith('Here is [my portfolio](https://example.com/portfolio).');
    expect(links(root)).toEqual([{ text: 'my portfolio', href: 'https://example.com/portfolio' }]);
    expect(widget.visibleTranscript().at(-1)?.text).toBe('Here is my portfolio.');
  });

  it('links www addresses and email addresses', async () => {
    const { root } = await replyWith('Visit www.example.com or write to me@example.com.');
    expect(links(root)).toEqual([
      { text: 'www.example.com', href: 'https://www.example.com/' },
      { text: 'me@example.com', href: 'mailto:me@example.com' },
    ]);
  });

  it('never runs markup or script links from a reply', async () => {
    const { root } = await replyWith('<img src=x onerror=alert(1)> [click](javascript:alert(1))');
    expect(root.querySelector('.message[data-role="assistant"] img')).toBeNull();
    expect(links(root)).toEqual([]);
  });

  it("leaves the Visitor's own message as plain text", async () => {
    const { root } = await replyWith('Thanks!', 'Is https://example.com yours?');
    expect(root.querySelector('.message[data-role="user"] a')).toBeNull();
  });

  it('makes links clickable in the speech bubble too, leaving keyboard users the ones in the history', async () => {
    const host = document.createElement('luzia-widget');
    host.setAttribute('endpoint', '/api/luzia');
    host.setAttribute('avatar', '/me.png');
    host.setAttribute('mode', 'inline');
    document.body.append(host);
    const widget = visitor(host);
    widget.type('Where?');
    await widget.click('Send');
    const reply = await server.nextReply();
    await reply.push('At https://example.com');
    const link = host.shadowRoot!.querySelector<HTMLAnchorElement>('.speech-text a');
    expect(link?.getAttribute('href')).toBe('https://example.com/');
    expect(link?.tabIndex).toBe(-1);
  });
});
