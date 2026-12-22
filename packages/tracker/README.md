# `okur`

Privacy-friendly reading analytics tracker (`< 3 KB` gzip, zero runtime dependencies, MIT license) for [Okur Analytics](https://github.com/Sezergumus/okur).

Tracks pageviews, SPA route transitions, engaged reading time (visible tab + recent input), scroll depth, end-of-article completion, per-section dwell time along the 40% reading line, and custom events — with zero cookies.

## Install

### Option 1: Drop-in `<script>` from your collector

```html
<script
  defer
  src="https://analytics.example.com/okur.js"
  data-site="my-blog"
  data-respect-dnt="true"
></script>
```

### Option 2: npm package (`okur`)

```bash
npm install okur
```

#### ESM programmatic API (`okur`)

```ts
import { initOkur, track, flush, destroy } from "okur";

initOkur({
  site: "my-blog",
  endpoint: "https://analytics.example.com/api/e",
  respectDnt: true,
});

track("download_dataset", { format: "csv" });
```

#### Zero-config auto mode (`okur/auto`)

```ts
import "okur/auto";
```

Reads `data-site`, `data-endpoint`, `data-respect-dnt`, and `data-debug` from the `<script>` tag automatically.

#### React & Next.js App Router (`okur/react` / `okur/next`)

```tsx
import { OkurScript, OkurArticle, OkurEnd, useOkur } from "okur/next";

// In app/layout.tsx
<OkurScript
  site="my-blog"
  endpoint="https://analytics.example.com/api/e"
  respectDnt
/>

// In your blog post layout
<OkurArticle words={post.wordCount}>
  {children}
  <OkurEnd />
</OkurArticle>
```

## Article & Privacy Attributes

| Attribute / Query | Purpose |
| :--- | :--- |
| `data-okur-article` | Marks the article root for word counting, scroll depth, and section dwell tracking. |
| `data-okur-words="1480"` | Optional build-time word count override. |
| `data-okur-end` | Empty sentinel placed right after the article body to detect completion. |
| `data-okur-ignore` | Excludes elements (e.g. table of contents, related posts, comments) from word counts and section tracking. |
| `data-respect-dnt="true"` | Honors Do Not Track (`navigator.doNotTrack === "1"`) and Global Privacy Control (`navigator.globalPrivacyControl === true`). |
| `?notrack=1` / `?notrack=0` | Persists or clears owner opt-out in `localStorage['okur.disabled']`. |
| `?okur_debug=1` / `debug: true` | Logs outgoing payloads and skip reasons to `console.debug`. |

## License

MIT — see [LICENSE](./LICENSE).
