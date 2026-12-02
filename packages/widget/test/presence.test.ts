import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineLuziaWidget } from '../src/index.ts';
import { installFakeFetch, type FakeFetch } from './support/fake-fetch.ts';
import { visitor } from './support/visitor.ts';

function mountWidget(attributes: Record<string, string> = {}) {
  const host = document.createElement('luzia-widget');
  for (const [name, value] of Object.entries({ endpoint: '/api/luzia', avatar: '/me.png', ...attributes })) {
    host.setAttribute(name, value);
  }
  document.body.append(host);
  return visitor(host);
}

let server: FakeFetch;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  defineLuziaWidget();
  server = installFakeFetch();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('lang');
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

async function ask(widget: ReturnType<typeof mountWidget>, question: string) {
  widget.type(question);
  await widget.click('Send');
  return server.nextReply();
}

describe("luzIA's presence beside her picture", () => {
  it('is online when the Visitor meets her', async () => {
    const widget = mountWidget();
    await widget.click('Ask luzIA about me');

    expect(widget.presence()).toBe('Online');
    expect(widget.presenceIsDecorative()).toBe(true);
  });

  it('listens while the Visitor types, and is online again when the box is cleared', async () => {
    const widget = mountWidget();
    await widget.click('Ask luzIA about me');

    widget.type('What does she');
    expect(widget.presence()).toBe('Listening…');

    widget.type('');
    expect(widget.presence()).toBe('Online');
  });

  it('thinks before the reply starts, with dots in her reply in the history', async () => {
    const widget = mountWidget();
    await widget.click('Ask luzIA about me');
    await ask(widget, 'What does she do?');

    expect(widget.presence()).toBe('Thinking…');
    expect(widget.isThinking()).toBe(true);
    expect(widget.avatar()?.speaking).toBe(true);
  });

  it('streams the reply straight into the history while she glows, then is online again', async () => {
    const widget = mountWidget();
    await widget.click('Ask luzIA about me');
    const reply = await ask(widget, 'What does she do?');

    await reply.push('She builds ');
    expect(widget.presence()).toBe('Replying…');
    expect(widget.isThinking()).toBe(false);
    expect(widget.visibleTranscript()).toEqual([
      { role: 'user', text: 'What does she do?' },
      { role: 'assistant', text: 'She builds ' },
    ]);

    await reply.push('web products.');
    await reply.end();
    expect(widget.visibleTranscript().at(-1)).toEqual({ role: 'assistant', text: 'She builds web products.' });
    expect(widget.presence()).toBe('Online');
    expect(widget.avatar()?.speaking).toBe(false);
  });

  it('is online over a restored conversation', async () => {
    const first = mountWidget();
    await first.click('Ask luzIA about me');
    const reply = await ask(first, 'What does she do?');
    await reply.push('She builds web products.');
    await reply.end();
    document.body.replaceChildren();

    const again = mountWidget();
    await again.click('Ask luzIA about me');

    expect(again.presence()).toBe('Online');
    expect(again.visibleTranscript().at(-1)).toEqual({ role: 'assistant', text: 'She builds web products.' });
  });

  it('keeps what she said and stops thinking when the reply fails half-way', async () => {
    const widget = mountWidget();
    await widget.click('Ask luzIA about me');
    const reply = await ask(widget, 'What does she do?');
    await reply.push('She builds');
    await reply.fail();

    expect(widget.visibleTranscript().at(-1)).toEqual({ role: 'assistant', text: 'She builds' });
    expect(widget.isThinking()).toBe(false);
    expect(widget.avatar()?.speaking).toBe(false);
  });

  it('names her state in Spanish on a Spanish page', async () => {
    document.documentElement.lang = 'es';
    const widget = mountWidget();
    await widget.click('Ask luzIA about me');
    expect(widget.presence()).toBe('En línea');

    widget.type('¿Qué');
    expect(widget.presence()).toBe('Escuchando…');
  });
});
