import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineLuziaWidget } from '../src/index.ts';
import { installFakeFetch } from './support/fake-fetch.ts';
import { visitor } from './support/visitor.ts';

function mountWidget(attributes: Record<string, string> = {}) {
  const host = document.createElement('luzia-widget');
  for (const [name, value] of Object.entries({ endpoint: '/api/luzia', avatar: '/me.png', ...attributes })) {
    host.setAttribute(name, value);
  }
  document.body.append(host);
  return visitor(host);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  defineLuziaWidget();
  installFakeFetch();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("luzIA peeking out of the closed launcher with the Owner's hello animation", () => {
  it('peeks out with it 4 seconds after loading, then every 1 minute 45 seconds, for 4 seconds each time', async () => {
    const widget = mountWidget({ 'avatar-waving': '/hello.webp' });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(widget.peekingImage()).toBeNull();

    await vi.advanceTimersByTimeAsync(1_000);
    expect(widget.peekingImage()).toBe('/hello.webp');

    await vi.advanceTimersByTimeAsync(4_000);
    expect(widget.peekingImage()).toBeNull();

    await vi.advanceTimersByTimeAsync(100_000);
    expect(widget.peekingImage()).toBeNull();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(widget.peekingImage()).toBe('/hello.webp');
  });

  it('plays the animation from its beginning each time she peeks out', async () => {
    const widget = mountWidget({ 'avatar-waving': '/hello.webp' });
    const image = () => widget.host.shadowRoot!.querySelector('.peek img')!.getAttribute('src');
    await vi.advanceTimersByTimeAsync(4_000);
    const first = image();
    await vi.advanceTimersByTimeAsync(105_000);
    expect(image()).not.toBe(first);
    expect(image()?.startsWith('/hello.webp#')).toBe(true);
  });

  it('needs only the hello animation, not an avatar', async () => {
    const widget = mountWidget({ avatar: '', 'avatar-waving': '/hello.webp' });
    await vi.advanceTimersByTimeAsync(4_000);
    expect(widget.peekingImage()).toBe('/hello.webp');
  });

  it('follows changes to the hello animation, and stops peeking when it is removed', async () => {
    const widget = mountWidget();
    const host = widget.host as HTMLElement & { avatarWaving: string };
    host.avatarWaving = '/hello.webp';
    await vi.advanceTimersByTimeAsync(4_000);
    expect(widget.peekingImage()).toBe('/hello.webp');

    host.removeAttribute('avatar-waving');
    expect(widget.peekingImage()).toBeNull();
    await vi.advanceTimersByTimeAsync(210_000);
    expect(widget.peekingImage()).toBeNull();
  });

  it('does not peek while the chat is open, and stops a peek when it opens', async () => {
    const widget = mountWidget({ 'avatar-waving': '/hello.webp' });
    await vi.advanceTimersByTimeAsync(4_000);
    await widget.click('Ask luzIA about me');
    expect(widget.peekingImage()).toBeNull();

    await vi.advanceTimersByTimeAsync(210_000);
    expect(widget.peekingImage()).toBeNull();
  });

  it('does not peek inline, or for Visitors who ask for reduced motion', async () => {
    const inline = mountWidget({ mode: 'inline', 'avatar-waving': '/hello.webp' });
    await vi.advanceTimersByTimeAsync(4_000);
    expect(inline.peekingImage()).toBeNull();

    document.body.replaceChildren();
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), media: query }));
    const calm = mountWidget({ 'avatar-waving': '/hello.webp' });
    await vi.advanceTimersByTimeAsync(4_000);
    expect(calm.peekingImage()).toBeNull();
  });
});

describe('without a hello animation', () => {
  it('shows nothing above the launcher, even with an avatar and its talking version', async () => {
    const widget = mountWidget({ 'avatar-speaking': '/me-talking.gif' });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(widget.peekingImage()).toBeNull();
    expect(widget.host.shadowRoot!.querySelector('.peek')!.childElementCount).toBe(0);
  });

  it('shows nothing when the hello animation cannot be loaded', async () => {
    const widget = mountWidget({ 'avatar-waving': '/missing.webp' });
    widget.host.shadowRoot!.querySelector('.peek img')!.dispatchEvent(new Event('error'));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(widget.peekingImage()).toBeNull();
  });
});
