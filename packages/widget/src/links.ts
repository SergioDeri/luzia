/**
 * Turns links in luzIA's replies into clickable anchors: markdown links
 * (`[my site](https://example.com)`), bare web addresses
 * (`https://example.com`, `www.example.com`) and email addresses. Everything
 * else stays plain text: the reply is never parsed as HTML, and only
 * `http:`, `https:` and `mailto:` links are made, so a reply can't run script.
 */

const MARKDOWN_LINK = String.raw`\[([^\]\n]+)\]\(\s*((?:https?:\/\/|mailto:|www\.)[^\s)]+)\s*\)`;
const WEB_ADDRESS = String.raw`(?:https?:\/\/|www\.)[^\s<>"'\x60]+`;
const EMAIL = String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}`;
const LINKS = new RegExp(`${MARKDOWN_LINK}|(${WEB_ADDRESS})|(${EMAIL})`, 'gi');

/** Punctuation that ends a sentence rather than the address ("see https://x.com."). */
const TRAILING = /[.,;:!?'"»”’]+$/;

/** Drops sentence punctuation and an unmatched closing bracket from the end of a bare address. */
function trimAddress(address: string): string {
  let trimmed = address;
  for (;;) {
    const before = trimmed;
    trimmed = trimmed.replace(TRAILING, '');
    for (const [open, close] of [['(', ')'], ['[', ']']] as const) {
      if (trimmed.endsWith(close) && count(trimmed, close) > count(trimmed, open)) trimmed = trimmed.slice(0, -1);
    }
    if (trimmed === before) return trimmed;
  }
}

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

function hrefFor(address: string): string | null {
  const href = /^www\./i.test(address) ? `https://${address}` : address;
  try {
    const url = new URL(href);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function anchor(text: string, href: string, focusable: boolean): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = href;
  link.textContent = text;
  if (!href.startsWith('mailto:')) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  // Inside a decorative copy (the speech bubble) the link still works by mouse or touch,
  // but keyboard and screen-reader users reach it in the history instead.
  if (!focusable) link.tabIndex = -1;
  return link;
}

/**
 * Replaces `target`'s content with `text`, its links made clickable. Pass
 * `focusable: false` for a copy hidden from assistive technology.
 */
export function renderWithLinks(target: HTMLElement, text: string, { focusable = true } = {}): void {
  const nodes: Node[] = [];
  let last = 0;
  for (const match of text.matchAll(LINKS)) {
    const [whole, label, markdownHref, web, email] = match;
    const start = match.index;
    let shown = whole;
    let link: HTMLAnchorElement | null = null;
    if (label !== undefined && markdownHref !== undefined) {
      const href = hrefFor(markdownHref);
      if (href) link = anchor(label, href, focusable);
    } else if (web !== undefined) {
      shown = trimAddress(web);
      const href = hrefFor(shown);
      if (href) link = anchor(shown, href, focusable);
    } else if (email !== undefined) {
      link = anchor(email, `mailto:${email}`, focusable);
    }
    if (!link) continue;
    if (start > last) nodes.push(document.createTextNode(text.slice(last, start)));
    nodes.push(link);
    last = start + shown.length;
  }
  if (last < text.length) nodes.push(document.createTextNode(text.slice(last)));
  target.replaceChildren(...nodes);
}
