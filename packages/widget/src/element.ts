import { failureKind, renderAlert } from './alert.ts';
import { Conversation, type ConversationState } from './conversation.ts';
import { renderWithLinks } from './links.ts';
import { persistConversation, storageKey } from './persistence.ts';
import { styles } from './styles.ts';

/** Tag name the widget is registered under. */
export const LUZIA_WIDGET_TAG = 'luzia-widget';

/**
 * How an Owner configures the widget. Each option is an attribute on
 * `<luzia-widget>` (kebab-case) and a prop on the React wrapper.
 */
export interface LuziaWidgetConfig {
  /** URL of the luzIA server handler, e.g. `/api/luzia`. */
  endpoint: string;
  /**
   * How Visitors can reach the Owner (an email address, a URL or any short
   * text), shown when luzIA is unavailable or the conversation limit is hit.
   */
  contact?: string;
  /** First thing the Visitor sees in the chat. Display only: never sent to the server. */
  greeting?: string;
  /**
   * Questions the Visitor can click to send, shown until the conversation
   * starts. As an attribute: a JSON array of strings, e.g.
   * `suggested-questions='["What role is she looking for?", "Is she open to remote work?"]'`.
   */
  suggestedQuestions?: readonly string[];
  /**
   * `bubble` (default): a floating pill in the corner (see `bubbleLabel`) that opens the chat.
   * `inline`: the chat is rendered inside the element itself, always open,
   * so it can live in a page section.
   */
  mode?: LuziaWidgetMode;
  /**
   * `light` (default), `dark`, or `auto` to follow the Visitor's
   * `prefers-color-scheme`. Colours are CSS custom properties (see styles.ts).
   */
  theme?: LuziaWidgetTheme;
  /**
   * URL of an image shown large and centred at the top of the chat, like a video call (the
   * Owner's photo, a logo…). Without one, luzIA's own icon is shown.
   */
  avatar?: string;
  /**
   * URL of an animated version of `avatar` (a GIF, animated WebP or APNG,
   * e.g. the Owner's picture moving its mouth), shown in its place while
   * luzIA talks: as she says the greeting and while a reply streams in. Same
   * size and framing as `avatar`, so one turns into the other in place.
   */
  avatarSpeaking?: string;
  /**
   * URL of the Owner's hello animation (waving, nodding…): an animated WebP,
   * GIF, APNG or SVG with a transparent background, about 4 seconds long (half
   * a second still as she rises, 3 of hello, half a second still as she ducks).
   * While the chat is closed, luzIA peeks out above the launcher with it 4
   * seconds after the page loads and every 1 minute 45 seconds from then on
   * (4 seconds each time), in bubble mode only. Without one, or when it can't
   * be loaded, nothing peeks out.
   */
  avatarWaving?: string;
  /**
   * Text on the floating pill that opens the chat (bubble mode), e.g.
   * `Pregúntale a luzIA sobre mí`. Default: `Ask luzIA about me`.
   */
  bubbleLabel?: string;
}

export type LuziaWidgetMode = 'bubble' | 'inline';
export type LuziaWidgetTheme = 'light' | 'dark' | 'auto';

// Lets this module be imported during server-side rendering, where there is no DOM.
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/**
 * luzIA's own introduction, in the page's language (Spanish or English), for
 * Owners who set no greeting: by the Owner's name when the server shares it.
 */
function defaultGreeting(name: string | null = null): string {
  const language = (document.documentElement.lang || navigator.language || 'en').toLowerCase();
  return language.startsWith('es')
    ? `¡Hola! Soy luzIA, una IA que responde preguntas sobre ${name ?? 'la persona de este portfolio'}: su experiencia, sus proyectos y lo que busca. ¿Qué te gustaría saber?`
    : `Hi! I’m luzIA, an AI agent that answers questions about ${name ?? 'the person behind this portfolio'}: their experience, their projects and what they’re looking for. What would you like to know?`;
}

/** How long the greeting waits for the Owner's name before luzIA introduces itself without it. */
const OWNER_WAIT_MS = 1_500;

/**
 * Asks the luzIA server who it talks about (GET on the endpoint; the server
 * lets browsers cache the answer). `null` when it can't say, e.g. an older server.
 */
function lookUpOwner(endpoint: string): Promise<string | null> {
  return fetch(endpoint, { headers: { accept: 'application/json' } })
    .then(async (response) => {
      if (!response.ok) return null;
      const body = (await response.json()) as { owner?: { name?: unknown } };
      return typeof body.owner?.name === 'string' && body.owner.name.trim() ? body.owner.name.trim() : null;
    })
    .catch(() => null);
}

/**
 * luzIA peeks out of the closed launcher for 4 seconds (half a second rising, 3 waving, half a
 * second ducking back down): first 4 seconds after the widget loads, then every 1 minute 45
 * seconds (counted from the start of one hello to the next).
 */
const PEEK_FOR_MS = 4_000;
const FIRST_PEEK_AFTER_MS = 4_000;
const PEEK_EVERY_MS = 105_000;

/** luzIA thinking, in her reply before it starts (decorative: the log is busy meanwhile). */
const THINKING_DOTS = '<span class="dot" aria-hidden="true"></span>'.repeat(3);

/** How long luzIA glows as she says the greeting. */
const GREETING_GLOW_MS = 1_400;

/** What luzIA is doing, shown beside her picture like a name tag in a video call. */
type Presence = 'idle' | 'listening' | 'thinking' | 'replying';

function presenceLabel(presence: Presence): string {
  const spanish = (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('es');
  const labels: Record<Presence, [string, string]> = {
    idle: ['En línea', 'Online'],
    listening: ['Escuchando…', 'Listening…'],
    thinking: ['Pensando…', 'Thinking…'],
    replying: ['Respondiendo…', 'Replying…'],
  };
  return labels[presence][spanish ? 0 : 1];
}

/** The floating pill's text when the Owner sets none (or an empty one). */
const DEFAULT_BUBBLE_LABEL = 'Ask luzIA about me';

/** luzIA's own icon, in the accent colours so it follows the Owner's theme. */
const LUZIA_ICON = `<svg viewBox="0 0 32 32" width="100%" height="100%" focusable="false">
  <circle cx="16" cy="16" r="16" fill="var(--luzia-accent-contrast)" />
  <path d="M16 6l2.6 6.4L25 15l-6.4 2.6L16 24l-2.6-6.4L7 15l6.4-2.6z" fill="var(--luzia-accent)" />
</svg>`;

const TEMPLATE = `
  <section class="panel" role="dialog" aria-label="luzIA" hidden>
    <header class="header">
      <span class="header-icon" aria-hidden="true">${LUZIA_ICON}</span>
      <h2 class="title">luzIA</h2>
      <button type="button" class="new-conversation" aria-label="Restart conversation">
        <svg viewBox="0 0 24 24" width="20" height="20" focusable="false" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        <span class="tooltip" aria-hidden="true">Restart conversation</span>
      </button>
      <button type="button" class="close" aria-label="Close luzIA chat">
        <svg viewBox="0 0 24 24" width="20" height="20" focusable="false" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </header>
    <div class="stage" aria-hidden="true">
      <span class="avatar"></span>
      <span class="presence"><span class="presence-dot"></span><span class="presence-text"></span></span>
    </div>
    <div class="body">
      <p class="greeting" hidden></p>
      <ol class="messages" role="log" aria-live="off"></ol>
      <p class="announcer" role="status"></p>
      <ul class="suggestions" aria-label="Suggested questions" hidden></ul>
    </div>
    <p class="alert" role="alert" hidden></p>
    <form class="composer">
      <textarea name="message" rows="2" aria-label="Message luzIA" placeholder="Ask a question…"></textarea>
      <button type="submit" class="send" aria-label="Send">
        <svg viewBox="0 0 24 24" width="18" height="18" focusable="false" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    </form>
  </section>
  <button type="button" class="bubble" aria-label="${DEFAULT_BUBBLE_LABEL}" aria-expanded="false">
    <span class="peek" aria-hidden="true"></span>
    <span class="bubble-icon" aria-hidden="true">${LUZIA_ICON}</span>
    <span class="bubble-label" aria-hidden="true"><span class="bubble-text">${DEFAULT_BUBBLE_LABEL}</span></span>
  </button>
`;

/**
 * `<luzia-widget endpoint="/api/luzia">`: a floating bubble that opens a chat
 * panel where the Visitor talks to the Agent, or with `mode="inline"` the chat
 * itself, embedded where the element sits. Attributes (see
 * {@link LuziaWidgetConfig}): `endpoint`, `contact`, `greeting`,
 * `suggested-questions` (JSON array of strings), `mode`, `theme`, `avatar` and `bubble-label`. Each is
 * also a property (`suggestedQuestions` takes an array).
 *
 * State lives in a {@link Conversation}; this element only renders its
 * snapshots and forwards Visitor input to it.
 */
export class LuziaWidgetElement extends BaseElement implements LuziaWidgetConfig {
  readonly conversation = new Conversation({ endpoint: () => this.endpoint });
  #view: View | null = null;

  get endpoint(): string {
    return this.getAttribute('endpoint') ?? '';
  }

  set endpoint(value: string) {
    this.setAttribute('endpoint', value);
  }

  get contact(): string {
    return this.getAttribute('contact') ?? '';
  }

  set contact(value: string) {
    this.setAttribute('contact', value);
  }

  /** The Owner's greeting; without the attribute, luzIA introduces itself. An empty `greeting=""` turns it off. */
  get greeting(): string {
    return this.getAttribute('greeting') ?? defaultGreeting();
  }

  set greeting(value: string) {
    this.setAttribute('greeting', value);
  }

  get suggestedQuestions(): string[] {
    return parseQuestions(this.getAttribute('suggested-questions'));
  }

  set suggestedQuestions(value: readonly string[]) {
    this.setAttribute('suggested-questions', JSON.stringify(value));
  }

  get mode(): LuziaWidgetMode {
    return this.getAttribute('mode') === 'inline' ? 'inline' : 'bubble';
  }

  set mode(value: LuziaWidgetMode) {
    this.setAttribute('mode', value);
  }

  // Styles key off the attribute itself, so the theme needs no view work.
  get theme(): LuziaWidgetTheme {
    const theme = this.getAttribute('theme');
    return theme === 'dark' || theme === 'auto' ? theme : 'light';
  }

  set theme(value: LuziaWidgetTheme) {
    this.setAttribute('theme', value);
  }

  get avatar(): string {
    return this.getAttribute('avatar') ?? '';
  }

  set avatar(value: string) {
    this.setAttribute('avatar', value);
  }

  get avatarSpeaking(): string {
    return this.getAttribute('avatar-speaking') ?? '';
  }

  set avatarSpeaking(value: string) {
    this.setAttribute('avatar-speaking', value);
  }

  get avatarWaving(): string {
    return this.getAttribute('avatar-waving') ?? '';
  }

  set avatarWaving(value: string) {
    this.setAttribute('avatar-waving', value);
  }

  /** The floating pill's text; without one (or with an empty one), `Ask luzIA about me`. */
  get bubbleLabel(): string {
    return this.getAttribute('bubble-label')?.trim() || DEFAULT_BUBBLE_LABEL;
  }

  set bubbleLabel(value: string) {
    this.setAttribute('bubble-label', value);
  }

  static get observedAttributes(): string[] {
    return ['greeting', 'suggested-questions', 'mode', 'avatar', 'avatar-speaking', 'avatar-waving', 'bubble-label'];
  }

  connectedCallback(): void {
    if (this.#view) return;
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${styles}</style>${TEMPLATE}`;
    persistConversation(this.conversation, storageKey(this.endpoint));
    // Without a greeting of the Owner's own, luzIA introduces itself by the Owner's name, which the server knows.
    let lookup: Promise<string | null> | null = null;
    const owner = () => {
      if (this.hasAttribute('greeting') || !this.endpoint) return null;
      lookup ??= lookUpOwner(this.endpoint);
      return lookup;
    };
    this.#view = new View(root, this.conversation, () => this.contact, owner);
    this.#view.configure(this);
    // Asked as the page loads, so the name is ready when the chat opens.
    void owner();
  }

  attributeChangedCallback(): void {
    this.#view?.configure(this);
  }
}

/** Reads the `suggested-questions` attribute: a JSON array of strings. Anything else yields none. */
function parseQuestions(value: string | null): string[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean);
}

/** The options the view renders, read from the element's attributes. */
type ViewOptions = Required<Omit<LuziaWidgetConfig, 'endpoint' | 'theme' | 'contact'>>;

/** The widget's DOM: wires Visitor input to the conversation and renders its state. */
class View {
  readonly #bubble: HTMLButtonElement;
  readonly #panel: HTMLElement;
  readonly #close: HTMLButtonElement;
  readonly #body: HTMLElement;
  readonly #greeting: HTMLElement;
  readonly #avatar: HTMLElement;
  readonly #stage: HTMLElement;
  readonly #presence: HTMLElement;
  /** luzIA's picture peeking out of the closed launcher (see {@link View.#peek}). */
  readonly #peeker: HTMLElement;
  #peekTimer: ReturnType<typeof setTimeout> | undefined;
  #peeks = 0;
  #greetingText = '';
  /** Whether luzIA has said this conversation's greeting (it shows once said, or over a restored conversation). */
  #greetingSaid = false;
  /** luzIA glows for a moment as she says the greeting. */
  #greetingGlow: ReturnType<typeof setTimeout> | undefined;
  readonly #host: HTMLElement;
  /** Stops following the visible area of the screen (see {@link View.#followViewport}). */
  #unfollowViewport: (() => void) | null = null;
  /** luzIA greets once per conversation: when the chat first shows, and again after "Restart conversation". */
  #greeted = false;
  readonly #messages: HTMLOListElement;
  readonly #announcer: HTMLElement;
  readonly #suggestions: HTMLUListElement;
  readonly #alert: HTMLElement;
  readonly #form: HTMLFormElement;
  readonly #input: HTMLTextAreaElement;
  readonly #send: HTMLButtonElement;
  readonly #conversation: Conversation;
  readonly #contact: () => string;
  #mode: LuziaWidgetMode = 'bubble';
  /** The text each message was last rendered from, so streaming only re-renders what changed. */
  readonly #rendered = new WeakMap<Element, string>();
  #wasStreaming = false;

  readonly #owner: () => Promise<string | null> | null;
  #ownerName: string | null = null;

  constructor(
    root: ShadowRoot,
    conversation: Conversation,
    contact: () => string,
    owner: () => Promise<string | null> | null = () => null,
  ) {
    this.#owner = owner;
    this.#conversation = conversation;
    this.#host = root.host as HTMLElement;
    this.#contact = contact;
    this.#bubble = root.querySelector('.bubble')!;
    this.#panel = root.querySelector('.panel')!;
    this.#close = root.querySelector('.close')!;
    this.#body = root.querySelector('.body')!;
    this.#greeting = root.querySelector('.greeting')!;
    this.#avatar = root.querySelector('.avatar')!;
    this.#stage = root.querySelector('.stage')!;
    this.#presence = root.querySelector('.presence-text')!;
    this.#peeker = root.querySelector('.peek')!;
    this.#messages = root.querySelector('.messages')!;
    this.#announcer = root.querySelector('.announcer')!;
    this.#suggestions = root.querySelector('.suggestions')!;
    this.#alert = root.querySelector('.alert')!;
    this.#form = root.querySelector('.composer')!;
    this.#input = this.#form.querySelector('textarea')!;
    this.#send = this.#form.querySelector('button')!;

    this.#bubble.addEventListener('click', () => this.#toggle(this.#bubble.getAttribute('aria-expanded') !== 'true'));
    this.#close.addEventListener('click', () => this.#toggle(false));
    this.#panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.#mode === 'bubble' && !event.isComposing) {
        event.preventDefault();
        this.#toggle(false);
      }
    });
    root.querySelector('.new-conversation')!.addEventListener('click', () => {
      conversation.reset();
      this.#greeted = false;
      this.#greetingSaid = false;
      this.#greet();
      this.#input.focus();
    });
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.#submit();
    });
    // While the Visitor types, luzIA listens.
    this.#input.addEventListener('input', () => this.#updatePresence(this.#conversation.state));
    this.#input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        this.#submit();
      }
    });

    const peekNow = () => {
      if (!this.#host.isConnected) return;
      this.#peek();
      setTimeout(peekNow, PEEK_EVERY_MS);
    };
    setTimeout(peekNow, FIRST_PEEK_AFTER_MS);

    conversation.subscribe((state) => this.#render(state));
    this.#render(conversation.state);
  }

  /** Applies the Owner's options; called on mount and whenever one changes. */
  configure(options: ViewOptions): void {
    this.#showAvatar(options.avatar.trim(), options.avatarSpeaking.trim());
    this.#showWaving(options.avatarWaving.trim());
    // The visible text is also the button's name, so voice control users can say what they see.
    this.#bubble.setAttribute('aria-label', options.bubbleLabel);
    this.#bubble.querySelector('.bubble-text')!.textContent = options.bubbleLabel;

    this.#greetingText = this.#ownerName && this.#owner() ? defaultGreeting(this.#ownerName) : options.greeting.trim();
    this.#greeting.textContent = this.#greetingText;

    this.#suggestions.replaceChildren(
      ...options.suggestedQuestions.map((question) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'suggestion';
        button.textContent = question;
        // The list hides once the conversation starts, so focus moves on to the message box.
        button.addEventListener('click', () => {
          if (this.#conversation.send(question)) this.#input.focus();
        });
        const item = document.createElement('li');
        item.append(button);
        return item;
      }),
    );
    this.#render(this.#conversation.state);

    if (options.mode !== this.#mode) this.#setMode(options.mode);
  }

  /** Inline: the panel is a always-open region of the page. Bubble: a dialog the bubble toggles. */
  #setMode(mode: LuziaWidgetMode): void {
    this.#mode = mode;
    const inline = mode === 'inline';
    this.#panel.setAttribute('role', inline ? 'region' : 'dialog');
    this.#bubble.hidden = inline;
    this.#close.hidden = inline;
    this.#setOpen(inline);
  }

  /**
   * The Visitor opens or closes the bubble's chat. Focus follows: into the
   * message box on open, back to the bubble on close.
   */
  #toggle(open: boolean): void {
    this.#setOpen(open);
    (open ? this.#input : this.#bubble).focus();
  }

  /**
   * While the chat is closed, luzIA peeks out of the launcher now and then:
   * she rises above its text, waves, and ducks back down. Only with the
   * Owner's picture (the talking version if there is one), only on screen,
   * and never for Visitors who ask for reduced motion. Decorative.
   */
  #peek(): void {
    const open = !this.#panel.hidden;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Only with a hello animation that loads: otherwise nothing peeks out.
    const waving = this.#peeker.firstElementChild as HTMLImageElement | null;
    const animation = waving?.dataset.waves;
    if (this.#mode !== 'bubble' || open || document.hidden || reduced || !waving || !animation || waving.hasAttribute('data-broken')) return;
    // The animation plays from its beginning each time. Browsers share one clock between
    // copies of the same image, so each peek gets its own address (the fragment is never fetched).
    waving.src = `${animation.split('#')[0]}#peek-${++this.#peeks}`;
    this.#bubble.toggleAttribute('data-peeking', true);
    clearTimeout(this.#peekTimer);
    this.#peekTimer = setTimeout(() => this.#bubble.removeAttribute('data-peeking'), PEEK_FOR_MS);
  }

  #setOpen(open: boolean): void {
    // Opening the chat cuts a peek short: luzIA is right there now.
    if (open) {
      clearTimeout(this.#peekTimer);
      this.#bubble.removeAttribute('data-peeking');
    }
    this.#panel.hidden = !open;
    this.#bubble.setAttribute('aria-expanded', String(open));
    if (open) this.#greet();
    this.#unfollowViewport?.();
    this.#unfollowViewport = open ? this.#followViewport() : null;
  }

  /**
   * On a phone the chat fills the screen, but an on-screen keyboard covers its
   * lower part and the browser scrolls the page under it, pushing luzIA's
   * picture and the latest messages out of view. While the chat is open it follows
   * the part of the screen that is actually visible (`visualViewport`), and
   * marks the host with `data-keyboard` so the picture gets smaller.
   */
  #followViewport(): (() => void) | null {
    const viewport = window.visualViewport;
    if (!viewport) return null;
    const fit = () => {
      const phone = this.#mode === 'bubble' && window.matchMedia('(max-width: 480px)').matches;
      if (!phone) return this.#clearViewport();
      this.#host.style.setProperty('--luzia-viewport-height', `${viewport.height}px`);
      this.#host.style.setProperty('--luzia-viewport-top', `${viewport.offsetTop}px`);
      // A keyboard takes a good part of the screen; browser bars alone don't.
      this.#host.toggleAttribute('data-keyboard', viewport.height < window.innerHeight * 0.75);
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      this.#clearViewport();
    };
  }

  #clearViewport(): void {
    this.#host.style.removeProperty('--luzia-viewport-height');
    this.#host.style.removeProperty('--luzia-viewport-top');
    this.#host.removeAttribute('data-keyboard');
  }

  /** luzIA says the greeting when a conversation starts empty (a restored one already has it at the top). */
  #greet(): void {
    if (this.#greeted || this.#panel.hidden) return;
    this.#greeted = true;
    const say = () => {
      if (!this.#greetingText || this.#panel.hidden || this.#conversation.state.messages.length > 0) return;
      this.#greetingSaid = true;
      clearTimeout(this.#greetingGlow);
      this.#stage.toggleAttribute('data-greeting', true);
      this.#greetingGlow = setTimeout(() => {
        this.#stage.removeAttribute('data-greeting');
        this.#updatePresence(this.#conversation.state);
      }, GREETING_GLOW_MS);
      this.#render(this.#conversation.state);
    };
    const lookup = this.#owner();
    if (!lookup) return say();
    // Wait briefly for the Owner's name; without it, luzIA still introduces itself.
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), OWNER_WAIT_MS));
    void Promise.race([lookup, timeout]).then((name) => {
      if (name) {
        this.#ownerName = name;
        this.#greetingText = defaultGreeting(name);
        this.#greeting.textContent = this.#greetingText;
      }
      say();
    });
  }

  /**
   * The Owner's image at the top of the chat, or luzIA's icon, and the
   * animated version shown while she talks, if any. Both stay loaded, stacked
   * in place, so switching between them never flickers. Decorative: the title
   * already says "luzIA".
   */
  #showAvatar(url: string, speakingUrl: string): void {
    const key = `${url}\n${url ? speakingUrl : ''}`;
    if (this.#avatar.dataset.shown === key) return;
    this.#avatar.dataset.shown = key;
    if (!url) {
      this.#avatar.innerHTML = LUZIA_ICON;
      return;
    }
    const image = (src: string, className: string) => {
      const img = document.createElement('img');
      img.src = src;
      img.alt = '';
      img.className = className;
      return img;
    };
    this.#avatar.replaceChildren(image(url, 'still'), ...(speakingUrl ? [image(speakingUrl, 'speaking')] : []));
  }

  /**
   * The Owner's hello animation, which luzIA peeks out of the closed launcher
   * with (see {@link View.#peek}). None, or one that fails to load, means she
   * never peeks out: nothing shows in its place.
   */
  #showWaving(url: string): void {
    const current = (this.#peeker.firstElementChild as HTMLImageElement | null)?.dataset.waves ?? '';
    if (current === url) return;
    clearTimeout(this.#peekTimer);
    this.#bubble.removeAttribute('data-peeking');
    if (!url) {
      this.#peeker.replaceChildren();
      return;
    }
    const image = document.createElement('img');
    image.alt = '';
    image.className = 'peek-image';
    image.dataset.waves = url;
    image.addEventListener('error', () => {
      image.dataset.broken = '';
      this.#bubble.removeAttribute('data-peeking');
    });
    image.src = url;
    this.#peeker.replaceChildren(image);
  }

  /** Sends what the Visitor typed; focus stays in (or returns to) the message box, since Send disables while streaming. */
  #submit(): void {
    const text = this.#input.value;
    if (!this.#conversation.send(text)) return;
    this.#input.value = '';
    this.#input.focus();
  }

  /**
   * The transcript is a log that is not live itself: announcing it would read
   * every streamed token. Instead the status region reads each reply once,
   * when it has finished streaming. Errors are announced by the alert.
   */
  #announce(state: ConversationState, streaming: boolean): void {
    const finished = this.#wasStreaming && !streaming;
    this.#wasStreaming = streaming;
    if (streaming || state.messages.length === 0) this.#announcer.textContent = '';
    if (!finished) return;
    const last = state.messages.at(-1);
    this.#announcer.textContent = state.status === 'idle' && last?.role === 'assistant' ? last.content : '';
  }

  /**
   * Like someone on a video call, luzIA shows she is there: she leans in while
   * the Visitor types, thinks before a reply (dots in her message), and glows
   * while it streams in. Her state is named beside the picture. All of it is
   * decorative: the status region announces each finished reply.
   */
  #updatePresence(state: ConversationState): void {
    const last = state.messages.at(-1);
    let presence: Presence = 'idle';
    if (state.status === 'streaming') presence = last?.role === 'assistant' && last.content ? 'replying' : 'thinking';
    else if (this.#input.value.trim() && !this.#input.disabled) presence = 'listening';
    this.#stage.dataset.presence = presence;
    // Her mouth moves while words come out: the greeting, or a reply as it streams in (not while she thinks).
    this.#stage.toggleAttribute('data-talking', presence === 'replying' || this.#stage.hasAttribute('data-greeting'));
    const label = presenceLabel(presence);
    if (this.#presence.textContent !== label) this.#presence.textContent = label;
  }

  #render(state: ConversationState): void {
    // Reuse existing message nodes so a streaming reply only updates its text.
    state.messages.forEach((message, index) => {
      const existing = this.#messages.children[index] as HTMLLIElement | undefined;
      let item = existing;
      if (!item || item.dataset.role !== message.role) {
        item = document.createElement('li');
        item.className = 'message';
        item.dataset.role = message.role;
        if (existing) existing.replaceWith(item);
        else this.#messages.append(item);
      }
      // A reply that hasn't started yet: luzIA is thinking.
      item.toggleAttribute('data-thinking', message.role === 'assistant' && message.content === '');
      if (this.#rendered.get(item) !== message.content) {
        this.#rendered.set(item, message.content);
        // luzIA's links are clickable; what the Visitor typed stays plain text.
        if (message.role === 'assistant' && message.content === '') item.innerHTML = THINKING_DOTS;
        else if (message.role === 'assistant') renderWithLinks(item, message.content);
        else item.textContent = message.content;
      }
    });
    while (this.#messages.children.length > state.messages.length) this.#messages.lastElementChild?.remove();
    // Suggestions only help the Visitor start; once the conversation has begun they go away.
    this.#suggestions.hidden = state.messages.length > 0 || this.#suggestions.children.length === 0;
    const streaming = state.status === 'streaming';
    this.#greeting.hidden = !this.#greetingText || (state.messages.length === 0 && !this.#greetingSaid);
    // The greeting's glow ends as soon as the Visitor speaks.
    if (state.messages.length > 0 && this.#stage.hasAttribute('data-greeting')) {
      clearTimeout(this.#greetingGlow);
      this.#stage.removeAttribute('data-greeting');
    }
    this.#body.scrollTop = this.#body.scrollHeight;

    // Like a video call: luzIA's avatar lights up while the reply comes in.
    this.#stage.toggleAttribute('data-speaking', streaming);
    this.#messages.setAttribute('aria-busy', String(streaming));
    this.#announce(state, streaming);

    // Error, limit and too-long states (see ./alert.ts).
    const failure = state.status === 'error' && state.error ? failureKind(state.error) : null;
    renderAlert(this.#alert, failure, this.#contact());
    const conversationOver = failure === 'limit';
    this.#input.disabled = conversationOver;
    this.#send.disabled = streaming || conversationOver;
    // A message that got no reply is given back for editing or resending (see ConversationState.unsent).
    if (state.unsent !== null && !conversationOver && !this.#input.value) this.#input.value = state.unsent;
    this.#updatePresence(state);
  }
}
