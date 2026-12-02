import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LuziaWidget, type LuziaWidgetProps } from '../src/index.ts';
import { installFakeFetch, type FakeFetch } from '../../widget/test/support/fake-fetch.ts';
import { visitor } from '../../widget/test/support/visitor.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let server: FakeFetch;
let root: Root;
let container: HTMLElement;

async function renderWidget(props: LuziaWidgetProps) {
  await act(async () => root.render(createElement(LuziaWidget, props)));
  const host = container.querySelector('luzia-widget');
  if (!host) throw new Error('<LuziaWidget> did not render a <luzia-widget>.');
  return visitor(host);
}

beforeEach(() => {
  server = installFakeFetch();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe('<LuziaWidget>', () => {
  it('renders the floating bubble that opens and closes the luzIA chat', async () => {
    const widget = await renderWidget({ endpoint: '/api/luzia' });
    expect(widget.isChatOpen()).toBe(false);

    await widget.click('Ask luzIA about me');
    expect(widget.isChatOpen()).toBe(true);
    expect(widget.chatTitle()).toBe('luzIA');

    await widget.click('Close luzIA chat');
    expect(widget.isChatOpen()).toBe(false);
  });

  it('sends messages to the endpoint prop and streams the reply', async () => {
    const widget = await renderWidget({ endpoint: 'https://luzia.example.com/chat' });
    await widget.click('Ask luzIA about me');
    widget.type('What role is Jamie looking for?');
    await widget.click('Send');

    expect(server.requests[0]?.url).toBe('https://luzia.example.com/chat');
    expect(server.requests[0]?.body).toEqual({ messages: [{ role: 'user', content: 'What role is Jamie looking for?' }] });

    const reply = await server.nextReply();
    await reply.push('Jamie is looking ');
    expect(widget.transcript().at(-1)).toEqual({ role: 'assistant', text: 'Jamie is looking ' });
    await reply.push('for a senior role.');
    await reply.end();
    expect(widget.transcript().at(-1)).toEqual({ role: 'assistant', text: 'Jamie is looking for a senior role.' });
  });

  it('uses the new endpoint when the prop changes', async () => {
    await renderWidget({ endpoint: '/api/old' });
    const widget = await renderWidget({ endpoint: '/api/new' });
    await widget.click('Ask luzIA about me');
    widget.type('Hi');
    await widget.click('Send');

    expect(server.requests[0]?.url).toBe('/api/new');
  });

  it('shows the contact prop when luzIA is unavailable', async () => {
    const widget = await renderWidget({ endpoint: '/api/luzia', contact: 'jamie@example.com' });
    await widget.click('Ask luzIA about me');
    server.failNextWithNetworkError();
    widget.type('Hi');
    await widget.click('Send');

    expect(widget.alert()).toMatch(/luzIA is unavailable/i);
    expect(widget.alertLink()).toBe('mailto:jamie@example.com');
  });

  it('shows the greeting prop and sends a clicked suggested question from the array prop', async () => {
    const widget = await renderWidget({
      endpoint: '/api/luzia',
      greeting: 'Hi! Ask me anything about Jamie.',
      suggestedQuestions: ['What role is Jamie looking for?', 'Is Jamie open to remote work?'],
    });
    await widget.click('Ask luzIA about me');

    expect(widget.greeting()).toBe('Hi! Ask me anything about Jamie.');
    expect(widget.suggestedQuestions()).toEqual(['What role is Jamie looking for?', 'Is Jamie open to remote work?']);

    await widget.click('Is Jamie open to remote work?');
    expect(server.requests[0]?.body).toEqual({ messages: [{ role: 'user', content: 'Is Jamie open to remote work?' }] });
    expect(widget.suggestedQuestions()).toEqual([]);
  });

  it('updates the suggested questions when the prop changes', async () => {
    await renderWidget({ endpoint: '/api/luzia', suggestedQuestions: ['Old question?'] });
    const widget = await renderWidget({ endpoint: '/api/luzia', suggestedQuestions: ['New question?'] });
    await widget.click('Ask luzIA about me');

    expect(widget.suggestedQuestions()).toEqual(['New question?']);
  });

  it('renders inline with the mode prop and applies the theme prop', async () => {
    const widget = await renderWidget({ endpoint: '/api/luzia', mode: 'inline', theme: 'dark' });

    expect(widget.isChatOpen()).toBe(true);
    expect(widget.hasButton('Ask luzIA about me')).toBe(false);
    expect(widget.chatColors()).toEqual({ surface: '#18181b', text: '#f4f4f5' });
  });

  it('labels the floating bubble from the bubbleLabel prop', async () => {
    const widget = await renderWidget({ endpoint: '/api/luzia', bubbleLabel: 'Pregúntale a luzIA sobre mí' });

    await widget.click('Pregúntale a luzIA sobre mí');

    expect(widget.isChatOpen()).toBe(true);
  });

  it("shows the Owner's avatar, and its talking version, from the avatar props", async () => {
    const widget = await renderWidget({ endpoint: '/api/luzia', mode: 'inline', avatar: '/me.jpg', avatarSpeaking: '/me.gif' });

    expect(widget.avatar()?.image).toBe('/me.jpg');
    expect(widget.avatar()?.talkingImage).toBe('/me.gif');
  });

  it('applies theme custom properties passed through the style prop', async () => {
    const widget = await renderWidget({ endpoint: '/api/luzia', className: 'portfolio-chat', style: { '--luzia-accent': '#e11d48' } });

    expect(widget.host.classList.contains('portfolio-chat')).toBe(true);
    expect(getComputedStyle(widget.button('Ask luzIA about me')).backgroundColor).toBe('#e11d48');
  });
});
