/**
 * Shadow DOM styles. Theme tokens are CSS custom properties the Owner can
 * override on the element (`luzia-widget { --luzia-accent: #e11d48; }`); an
 * Owner's value wins over both the light and the dark palette.
 *
 * - `--luzia-accent` / `--luzia-accent-contrast`: bubble, the light behind luzIA, Visitor messages, buttons, and text on them
 * - `--luzia-surface` / `--luzia-text`: chat background and text
 * - `--luzia-muted`: Agent messages, greeting and suggested questions
 * - `--luzia-border`: input and inline-panel borders
 * - `--luzia-font`: font family
 * - `--luzia-inline-height`: height of the chat in inline mode
 * - `--luzia-avatar-size`: height of luzIA's picture at the top of the chat (default: 6rem to 11rem, by screen height)
 * - `--luzia-peek-size`: height of the hello animation when luzIA peeks out of the closed launcher (default: 8.5rem)
 *
 * Every control is at least 44px square (a comfortable tap target) and shows
 * a focus ring for keyboard users. Below 480px wide the bubble's chat fills
 * the screen; the inline chat stays in the page at full width.
 */
export const styles = `
  :host {
    --luzia-accent: #4f46e5;
    --luzia-accent-contrast: #ffffff;
    --luzia-surface: #ffffff;
    --luzia-text: #18181b;
    --luzia-muted: #f4f4f5;
    --luzia-font: system-ui, -apple-system, 'Segoe UI', sans-serif;
    --luzia-border: #d4d4d8;
    --luzia-inline-height: 38rem;
    --luzia-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
    /* How strongly the accent lights the top of the chat, behind luzIA. */
    --luzia-glow-strength: 22%;
    position: fixed;
    right: 1.25rem;
    bottom: 1.25rem;
    z-index: 2147483000;
    font-family: var(--luzia-font);
    color: var(--luzia-text);
  }
  :host([theme='dark']) {
    --luzia-glow-strength: 30%;
    --luzia-surface: #18181b;
    --luzia-text: #f4f4f5;
    --luzia-muted: #27272a;
    --luzia-border: #3f3f46;
  }
  @media (prefers-color-scheme: dark) {
    :host([theme='auto']) {
      --luzia-glow-strength: 30%;
      --luzia-surface: #18181b;
      --luzia-text: #f4f4f5;
      --luzia-muted: #27272a;
      --luzia-border: #3f3f46;
    }
  }
  [hidden] { display: none !important; }
  button { min-width: 44px; min-height: 44px; }
  button:focus-visible,
  textarea:focus-visible {
    outline: 2px solid var(--luzia-accent);
    outline-offset: 2px;
  }
  /* The message box shows focus on its whole field (see .composer:focus-within). */
  .composer textarea:focus-visible { outline: none; }
  ::selection { background: color-mix(in srgb, var(--luzia-accent) 28%, transparent); }
  .message[data-role='user']::selection { background: color-mix(in srgb, var(--luzia-accent-contrast) 35%, transparent); }
  /* Read by screen readers only: each finished reply (see the element's View). */
  .announcer {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
    border: 0;
  }
  /*
   * The launcher: a pill with luzIA's icon and an invitation to ask. With the
   * chat open it folds into just the icon: the text fades and blurs out first,
   * then the pill narrows (unfolding, the pill widens first, then the text comes in).
   */
  .bubble {
    display: flex;
    align-items: center;
    height: 3.25rem;
    margin-left: auto;
    padding: 0 0.45rem;
    border: none;
    border-radius: 999px;
    background: var(--luzia-accent);
    color: var(--luzia-accent-contrast);
    font: 600 0.95rem var(--luzia-font);
    box-shadow: 0 6px 20px rgb(0 0 0 / 0.2);
    cursor: pointer;
    transition: transform 160ms ease-out, box-shadow 160ms ease-out;
    position: relative;
  }
  /*
   * With the Owner's hello animation, luzIA peeks out of the closed launcher
   * now and then, above its text: she rises from its top edge (clipped there,
   * as if from behind it), says hello, and ducks back down.
   */
  .peek {
    position: absolute;
    left: calc(50% + 1.15rem);
    bottom: calc(100% - 1px);
    width: 10.5rem;
    height: var(--luzia-peek-size, 8.5rem);
    transform: translateX(-50%);
    clip-path: inset(-3rem -3rem 0 -3rem);
    pointer-events: none;
  }
  .peek-image {
    display: block;
    height: 100%;
    width: 100%;
    object-fit: contain;
    object-position: 50% 100%;
    transform: translateY(105%);
    transform-origin: 50% 100%;
    filter: drop-shadow(0 4px 10px rgb(0 0 0 / 0.18));
  }
  /* The animation says hello; she only rises and ducks: half a second up, gently settling;
     half a second down, easing in and out (no sudden drop). */
  .bubble[data-peeking] .peek-image { animation: luzia-peek-rise 4s both; }
  @keyframes luzia-peek-rise {
    0% { transform: translateY(105%); animation-timing-function: cubic-bezier(0.23, 1, 0.32, 1); }
    12.5%, 87.5% { transform: translateY(0); animation-timing-function: cubic-bezier(0.65, 0, 0.35, 1); }
    100% { transform: translateY(105%); }
  }
  @media (hover: hover) and (pointer: fine) {
    .bubble:hover { transform: translateY(-1px); box-shadow: 0 8px 24px rgb(0 0 0 / 0.25); }
  }
  .bubble:active { transform: scale(0.97); }
  .bubble-icon { display: block; width: 2.35rem; height: 2.35rem; flex: none; }
  .bubble-icon svg { display: block; }
  /* The star turns a little as the pill folds and unfolds. */
  .bubble-icon path {
    transform-box: fill-box;
    transform-origin: center;
    transition: transform 400ms var(--luzia-ease-out);
  }
  .bubble[aria-expanded='true'] .bubble-icon path { transform: rotate(90deg); }
  .bubble-label {
    display: block;
    overflow: hidden;
    max-width: 14rem;
    transition: max-width 320ms var(--luzia-ease-out);
  }
  .bubble-text {
    display: block;
    padding: 0 0.95rem 0 0.6rem;
    white-space: nowrap;
    transition: opacity 200ms ease 90ms, filter 200ms ease 90ms, transform 200ms ease-out 90ms;
  }
  .bubble[aria-expanded='true'] .bubble-label {
    max-width: 0;
    transition-delay: 60ms;
  }
  .bubble[aria-expanded='true'] .bubble-text {
    opacity: 0;
    filter: blur(3px);
    transform: translateX(-0.4rem);
    transition-duration: 140ms;
    transition-delay: 0ms;
  }
  /* Less motion: the text still fades, but nothing moves or turns (and luzIA doesn't peek). */
  @media (prefers-reduced-motion: reduce) {
    .peek { display: none; }
    .bubble, .bubble-label, .bubble-icon path { transition: none; }
    .bubble:hover, .bubble:active, .bubble-text, .bubble[aria-expanded='true'] .bubble-text { transform: none; }
    .bubble-text, .bubble[aria-expanded='true'] .bubble-text { filter: none; transition: opacity 150ms ease; }
  }
  .panel {
    display: flex;
    flex-direction: column;
    width: min(24rem, calc(100vw - 2.5rem));
    height: min(40rem, calc(100vh - 7rem));
    margin-bottom: 0.75rem;
    background: var(--luzia-surface);
    /* luzIA's light (.stage::before) sits behind the header and stage, above this background. */
    isolation: isolate;
    border: 1px solid color-mix(in srgb, var(--luzia-border) 70%, transparent);
    border-radius: 1.25rem;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.06), 0 24px 48px -12px rgb(0 0 0 / 0.3);
    overflow: hidden;
  }
  /* Opening grows the chat out of the launcher below it; closing is instant. */
  :host(:not([mode='inline'])) .panel {
    transform-origin: bottom right;
    transition: opacity 200ms ease-out, transform 240ms var(--luzia-ease-out);
    @starting-style {
      opacity: 0;
      transform: translateY(8px) scale(0.97);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host(:not([mode='inline'])) .panel {
      transition: opacity 150ms ease;
      @starting-style { transform: none; }
    }
  }
  :host([mode='inline']) {
    position: static;
    display: block;
    z-index: auto;
  }
  :host([mode='inline']) .panel {
    position: static;
    width: 100%;
    height: var(--luzia-inline-height);
    margin: 0;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
  }
  /* Quiet: luzIA's mark and name, then two icon buttons. The light below carries the colour. */
  .header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.375rem 0.375rem 0 0.875rem;
    color: var(--luzia-text);
  }
  .header-icon { display: block; width: 1.5rem; height: 1.5rem; flex: none; }
  .header-icon svg { display: block; }
  .header-icon circle { fill: var(--luzia-accent); }
  .header-icon path { fill: var(--luzia-accent-contrast); }
  /* Like a video call: luzIA's whole picture at the top, her state beside it like a name tag. */
  .stage {
    --luzia-avatar-height: var(--luzia-avatar-size, clamp(6rem, 26vh, 11rem));
    position: relative;
    flex: none;
    display: flex;
    justify-content: center;
    align-items: flex-end;
    padding: 0.25rem 1rem 0;
    border-bottom: 1px solid color-mix(in srgb, var(--luzia-border) 75%, transparent);
  }
  /* She stands in a soft light of the accent colour. */
  .stage::before {
    content: '';
    position: absolute;
    z-index: -1;
    left: 50%;
    bottom: -3rem;
    width: 22rem;
    height: 15rem;
    transform: translateX(-50%);
    background: radial-gradient(closest-side, color-mix(in srgb, var(--luzia-accent) var(--luzia-glow-strength), transparent), transparent);
    pointer-events: none;
  }
  /* The picture is shown whole, in its own shape (a cut-out stands on the divider line). */
  .avatar {
    display: grid;
    grid-template-rows: 100%;
    flex: none;
    height: var(--luzia-avatar-height);
  }
  /* The still picture and its talking version share one place; only one shows at a time. */
  .avatar > * { grid-area: 1 / 1; }
  .avatar .speaking { opacity: 0; }
  .stage[data-talking] .avatar .speaking { opacity: 1; }
  .stage[data-talking] .avatar:has(.speaking) .still { opacity: 0; }
  .avatar img,
  .avatar svg {
    display: block;
    height: 100%;
    width: auto;
    max-width: 100%;
    object-fit: contain;
    transform-origin: 50% 100%;
    transition: filter 0.2s ease, transform 360ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .avatar svg { aspect-ratio: 1; margin-bottom: 0.5rem; height: calc(100% - 0.5rem); }
  /* luzIA's own icon: the star on a disc lit by the accent, not a flat white circle. */
  .avatar svg circle { fill: color-mix(in srgb, var(--luzia-accent) 12%, var(--luzia-surface)); }
  /* While the Visitor types, she leans in a little, as someone listening does. */
  .stage[data-presence='listening'] .avatar img,
  .stage[data-presence='listening'] .avatar svg { transform: scale(1.025) rotate(-1deg); }
  /* Speaking (the greeting, or a reply as it streams in): a soft glow breathes along her outline. */
  .stage[data-speaking] .avatar img,
  .stage[data-speaking] .avatar svg,
  .stage[data-greeting] .avatar img,
  .stage[data-greeting] .avatar svg {
    filter: drop-shadow(0 0 6px var(--luzia-accent));
    animation: luzia-speaking 1.4s ease-in-out infinite;
  }
  @keyframes luzia-speaking {
    50% { filter: drop-shadow(0 0 14px var(--luzia-accent)); }
  }
  /* Her state, like the name tag in a video call: a dot that is lit while she is busy. */
  /* Centred under her, on the divider line, like the name tag in a video call. */
  .presence {
    position: absolute;
    z-index: 1;
    left: 50%;
    bottom: 0;
    transform: translate(-50%, 50%);
    display: flex;
    align-items: center;
    gap: 0.45rem;
    max-width: calc(100% - 2rem);
    padding: 0.3rem 0.7rem 0.3rem 0.55rem;
    border-radius: 999px;
    background: var(--luzia-surface);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.06), 0 0 0 1px color-mix(in srgb, var(--luzia-border) 60%, transparent);
    color: color-mix(in srgb, var(--luzia-text) 72%, transparent);
    font-size: 0.8125rem;
    font-weight: 500;
    line-height: 1.2;
    white-space: nowrap;
  }
  .presence-dot {
    flex: none;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: #16a34a;
    box-shadow: 0 0 0 3px color-mix(in srgb, #16a34a 18%, transparent);
    transition: background-color 200ms ease, box-shadow 200ms ease;
  }
  .stage:not([data-presence='idle']) .presence-dot {
    background: var(--luzia-accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--luzia-accent) 22%, transparent);
    animation: luzia-pulse 1.2s ease-in-out infinite;
  }
  .stage:not([data-presence='idle']) .presence-text { color: var(--luzia-text); }
  @keyframes luzia-pulse {
    50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--luzia-accent) 8%, transparent); }
  }
  @media (prefers-reduced-motion: reduce) {
    .avatar img, .avatar svg { transition: filter 0.2s ease; transform: none !important; }
    .stage[data-speaking] .avatar img,
    .stage[data-speaking] .avatar svg,
    .stage[data-greeting] .avatar img,
    .stage[data-greeting] .avatar svg,
    .stage:not([data-presence='idle']) .presence-dot { animation: none; }
    /* A moving mouth is motion too: the still picture stays. */
    .stage[data-talking] .avatar .speaking { opacity: 0; }
    .stage[data-talking] .avatar:has(.speaking) .still { opacity: 1; }
  }
  .title { margin: 0; font-size: 0.95rem; font-weight: 650; letter-spacing: -0.01em; }
  .new-conversation,
  .close {
    color: color-mix(in srgb, var(--luzia-text) 65%, transparent);
  }
  /* Restart: a circular arrow, named by a tooltip on hover or keyboard focus. */
  .new-conversation {
    position: relative;
    display: grid;
    place-items: center;
    margin-inline: auto 0.25rem;
    padding: 0;
    border: none;
    border-radius: 0.75rem;
    background: transparent;
    cursor: pointer;
    transition: background-color 150ms ease, color 150ms ease, transform 160ms ease-out;
  }
  .new-conversation svg { display: block; transition: transform 300ms cubic-bezier(0.23, 1, 0.32, 1); }
  .new-conversation:active { transform: scale(0.94); }
  .tooltip {
    position: absolute;
    top: calc(100% + 0.4rem);
    right: 0;
    z-index: 1;
    padding: 0.35rem 0.6rem;
    border-radius: 0.375rem;
    background: var(--luzia-text);
    color: var(--luzia-surface);
    font: 500 0.75rem var(--luzia-font);
    white-space: nowrap;
    box-shadow: 0 4px 12px rgb(0 0 0 / 0.18);
    pointer-events: none;
    opacity: 0;
    transform: translateY(-2px) scale(0.97);
    transform-origin: top right;
    /* Leaving: quick, with no wait. */
    transition: opacity 100ms ease-out, transform 100ms ease-out;
  }
  /* Appearing: after a short pause, so passing over the button does not flash it. */
  .new-conversation:focus-visible .tooltip {
    opacity: 1;
    transform: none;
    transition: opacity 125ms ease-out, transform 125ms ease-out;
  }
  @media (hover: hover) and (pointer: fine) {
    .new-conversation:hover,
    .close:hover { background-color: color-mix(in srgb, var(--luzia-text) 8%, transparent); color: var(--luzia-text); }
    /* The arrow winds back a little, hinting at what it does. */
    .new-conversation:hover svg { transform: rotate(-45deg); }
    .new-conversation:hover .tooltip {
      opacity: 1;
      transform: none;
      transition: opacity 125ms ease-out 350ms, transform 125ms ease-out 350ms;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .tooltip, .new-conversation:active, .new-conversation svg { transform: none !important; }
  }
  .close {
    display: grid;
    place-items: center;
    padding: 0;
    border: none;
    border-radius: 0.75rem;
    background: transparent;
    cursor: pointer;
    transition: background-color 150ms ease, color 150ms ease, transform 160ms ease-out;
  }
  .close svg { display: block; }
  .close:active { transform: scale(0.94); }
  @media (prefers-reduced-motion: reduce) {
    .close:active { transform: none; }
  }
  .body {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    /* Room at the top for luzIA's name tag, which sits on the divider line. */
    padding: 1.5rem 1rem 0.75rem;
    overflow-y: auto;
  }
  .body {
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, var(--luzia-text) 22%, transparent) transparent;
  }
  /* Messages: soft, with the corner nearest the speaker drawn in, like a tail. */
  .greeting,
  .message {
    max-width: 85%;
    margin: 0;
    padding: 0.55rem 0.875rem;
    border-radius: 1.125rem;
    font-size: 0.9375rem;
    line-height: 1.45;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .greeting,
  .message[data-role='assistant'] {
    align-self: flex-start;
    border-bottom-left-radius: 0.375rem;
    background: var(--luzia-muted);
    transform-origin: bottom left;
  }
  /* Before her reply starts, luzIA thinks in her own message: three dots that rise in turn. */
  .message[data-thinking] {
    display: flex;
    gap: 0.3rem;
    padding-block: 0.85rem;
  }
  .message[data-thinking] .dot {
    width: 0.4rem;
    height: 0.4rem;
    border-radius: 50%;
    background: color-mix(in srgb, var(--luzia-text) 45%, transparent);
    animation: luzia-think 1.1s ease-in-out infinite;
  }
  .message[data-thinking] .dot:nth-child(2) { animation-delay: 160ms; }
  .message[data-thinking] .dot:nth-child(3) { animation-delay: 320ms; }
  @keyframes luzia-think {
    0%, 60%, 100% { transform: translateY(0); opacity: 0.55; }
    30% { transform: translateY(-3px); opacity: 1; }
  }
  @media (prefers-reduced-motion: reduce) {
    .message[data-thinking] .dot { animation: luzia-fade 1.1s ease-in-out infinite alternate; }
  }
  /* Links in luzIA's replies: underlined in the text's own colour, so they read as links on any theme. */
  .message a {
    color: inherit;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.15em;
    border-radius: 0.125rem;
  }
  .message a:hover { text-decoration-thickness: 2px; }
  .message a:focus-visible {
    outline: 2px solid var(--luzia-accent);
    outline-offset: 1px;
  }
  .messages {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }
  .message[data-role='user'] {
    align-self: flex-end;
    border-bottom-right-radius: 0.375rem;
    background: var(--luzia-accent);
    color: var(--luzia-accent-contrast);
    box-shadow: 0 6px 16px -8px color-mix(in srgb, var(--luzia-accent) 80%, transparent);
    transform-origin: bottom right;
  }
  /* A little more room where the speaker changes. */
  .message[data-role='assistant'] + .message[data-role='user'],
  .message[data-role='user'] + .message[data-role='assistant'] { margin-top: 0.375rem; }
  .greeting:not([hidden]) + .messages:not(:empty) { margin-top: 0.375rem; }
  /* Each new message rises into place once. */
  .greeting, .message { animation: luzia-rise 260ms var(--luzia-ease-out); }
  @keyframes luzia-rise {
    from { opacity: 0; transform: translateY(6px) scale(0.98); }
  }
  @keyframes luzia-fade {
    from { opacity: 0; }
  }
  .suggestions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
    margin: auto 0 0;
    padding: 0;
    list-style: none;
  }
  /* Questions the Visitor could ask, tinted with the accent; they arrive one after another. */
  .suggestions li { animation: luzia-rise 320ms var(--luzia-ease-out) both; transform-origin: bottom right; }
  .suggestions li:nth-child(2) { animation-delay: 50ms; }
  .suggestions li:nth-child(3) { animation-delay: 100ms; }
  .suggestions li:nth-child(n + 4) { animation-delay: 150ms; }
  .suggestion {
    padding: 0.5rem 0.9rem;
    border: 1px solid color-mix(in srgb, var(--luzia-accent) 24%, transparent);
    border-radius: 999px;
    background: color-mix(in srgb, var(--luzia-accent) 7%, var(--luzia-surface));
    color: color-mix(in srgb, var(--luzia-accent) 60%, var(--luzia-text));
    font: 500 0.875rem/1.3 var(--luzia-font);
    text-align: left;
    cursor: pointer;
    transition: background-color 150ms ease, border-color 150ms ease, transform 160ms ease-out;
  }
  @media (hover: hover) and (pointer: fine) {
    .suggestion:hover {
      border-color: color-mix(in srgb, var(--luzia-accent) 45%, transparent);
      background: color-mix(in srgb, var(--luzia-accent) 13%, var(--luzia-surface));
    }
  }
  .suggestion:active { transform: scale(0.97); }
  @media (prefers-reduced-motion: reduce) {
    .greeting, .message, .suggestions li { animation-name: luzia-fade; }
    .suggestion:active { transform: none; }
  }
  .alert {
    margin: 0 1rem 0.5rem;
    font-size: 0.875rem;
    color: #b91c1c;
  }
  .alert a {
    color: inherit;
  }
  /* One rounded field: the message box with a round Send button inside it. */
  .composer {
    display: flex;
    align-items: flex-end;
    gap: 0.375rem;
    margin: 0 0.75rem 0.75rem;
    padding: 0.25rem 0.25rem 0.25rem 1rem;
    border: 1px solid var(--luzia-border);
    border-radius: 1.5rem;
    background: var(--luzia-surface);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }
  .composer:focus-within {
    border-color: color-mix(in srgb, var(--luzia-accent) 60%, var(--luzia-border));
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--luzia-accent) 16%, transparent);
  }
  .composer textarea {
    flex: 1;
    box-sizing: border-box;
    min-height: 2.75rem;
    max-height: 8rem;
    resize: none;
    padding: 0.7rem 0;
    border: none;
    background: transparent;
    color: var(--luzia-text);
    caret-color: var(--luzia-accent);
    font: inherit;
    font-size: 0.9375rem;
    line-height: 1.4;
    /* Grows with what is typed, where supported. */
    field-sizing: content;
  }
  .composer textarea::placeholder { color: color-mix(in srgb, var(--luzia-text) 55%, transparent); }
  .composer textarea:disabled { cursor: not-allowed; }
  .send {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--luzia-accent);
    color: var(--luzia-accent-contrast);
    cursor: pointer;
    transition: background-color 150ms ease, opacity 150ms ease, transform 160ms ease-out;
  }
  .send svg { display: block; }
  @media (hover: hover) and (pointer: fine) {
    .send:not(:disabled):hover { background: color-mix(in srgb, var(--luzia-accent) 86%, #000); }
  }
  .send:not(:disabled):active { transform: scale(0.94); }
  .send:disabled { opacity: 0.35; cursor: default; }
  @media (prefers-reduced-motion: reduce) {
    .send:not(:disabled):active { transform: none; }
  }
  @media (max-width: 480px) {
    /* The whole visible screen: above the on-screen keyboard when it is open (set by the element from visualViewport). */
    .panel {
      position: fixed;
      top: var(--luzia-viewport-top, 0px);
      left: 0;
      width: 100vw;
      height: var(--luzia-viewport-height, 100vh);
      margin: 0;
      border: none;
      border-radius: 0;
    }
    @supports (height: 100dvh) {
      .panel { height: var(--luzia-viewport-height, 100dvh); }
    }
    /* With the keyboard open there is little room: a smaller picture keeps the last messages in view. */
    :host([data-keyboard]) .stage { --luzia-avatar-height: 4.5rem; }
    /* Inline, the chat stays in the page but never taller than the screen. */
    :host([mode='inline']) .panel { height: min(var(--luzia-inline-height), 85vh); }
    .composer { margin-bottom: max(0.75rem, env(safe-area-inset-bottom)); }
    :host(:not([mode='inline'])) .panel { transform-origin: bottom center; }
    /* The chat fills the screen, so the folded launcher would sit over the send button: the header's close button closes it here. */
    .bubble[aria-expanded='true'] { display: none; }
    /* Below 16px, mobile browsers zoom the page when the text box gets focus. */
    .composer textarea { font-size: 16px; }
  }
`;
