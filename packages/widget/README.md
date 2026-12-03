# luzia-widget

**Live example:** [sergioderi.dev](https://sergioderi.dev), a portfolio running luzIA. Open the chat and ask a question.

The luzIA chat widget: a framework-free `<luzia-widget>` Web Component that Visitors use to chat with the Agent about the Owner. A floating bubble by default, or an inline chat with `mode="inline"`.

On any site, load the self-registering script bundle (a single file, no dependencies):

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/luzia-widget/dist/luzia-widget.js"></script>
<luzia-widget endpoint="https://your-luzia-server.vercel.app/api/luzia" contact="you@example.com"></luzia-widget>
```

With a bundler:

```ts
import { defineLuziaWidget } from 'luzia-widget';
defineLuziaWidget();
```

Attributes: `endpoint`, `contact`, `greeting` (said by luzIA when a conversation starts; a default introduction when unset, none with `greeting=""`), `suggested-questions` (JSON array), `mode` (`bubble` | `inline`), `theme` (`light` | `dark` | `auto`), `avatar` (image URL shown large at the top of the chat, like a video call; luzIA's icon when unset), `avatar-speaking` (an animated version of the avatar, e.g. a GIF moving its mouth, shown while luzIA talks), `avatar-waving` (your hello animation: luzIA peeks out above the closed launcher with it; nothing peeks out without one, see [Hello animation](../../README.md#hello-animation)), `bubble-label` (text on the floating pill; `Ask luzIA about me` when unset). Theme colours are `--luzia-*` CSS custom properties. See the [root README](../../README.md#widget) for details. For React, use [`luzia-react`](../react).

`pnpm build` emits the module build and `dist/luzia-widget.js` (the script bundle, built with esbuild from `src/register.ts`).
