# Site Integration Guide

This guide covers the snippets needed to connect a website (e.g. `example.com`) to an Okur Analytics collector hosted at `analytics.example.com`.

Replace `analytics.example.com` with your collector host and `my-blog` with your site `id` from the `sites` table.

## 1. Script Tag

### Plain HTML / Astro / Static Sites

Include the deferred script tag inside `<head>`:

```html
<script
  defer
  src="https://analytics.example.com/okur.js"
  data-site="my-blog"
></script>
```

### Next.js App Router (`app/layout.tsx`)

Add the tracker script to your root layout so both initial loads and client-side App Router navigations are recorded:

```tsx
import Script from "next/script";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script
          src="https://analytics.example.com/okur.js"
          data-site="my-blog"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
```

### Owner Opt-Out (`?notrack`)

Open this URL once in each browser/device you use so your own visits are never recorded:

```text
https://example.com/?notrack=1
```

To re-enable tracking on a test browser:

```text
https://example.com/?notrack=0
```

## 2. Article Reading Markup

In your post layout, mark the article root with `data-okur-article` and place an empty `data-okur-end` sentinel immediately after the article body (before footer links or comments). Wrap each `<h2>` section in a `<section>` with a heading `id` (for example via `rehype-sectionize`) so Okur Analytics automatically builds the section skeleton and measures dwell time along the 40% reading line:

```html
<article data-okur-article>
  <!-- Article content with <section><h2 id="...">...</h2>...</section> -->
  <div data-okur-end aria-hidden="true"></div>
</article>
```

Optional: if you want to pass an exact build-time word count instead of counting DOM text, add `data-okur-words="1480"` on the `<article>` element.

## 3. Custom Events

Call `window.okur?.track(name, props)` for high-signal interactions. Property values must be flat primitives (`string`, `number`, or `boolean`):

```ts
// Dataset download button
window.okur?.track("download_dataset", {
  guide: "getting-started",
  format: "csv", // or "json"
});

// Copy-snippet button
window.okur?.track("copy_snippet", {
  target: "cli",
});

// Newsletter interaction
window.okur?.track("newsletter_open", {
  placement: "footer",
});
```

## 4. `/privacy` Page Copy

Short privacy note template ready for `example.com/privacy`:

```markdown
# Privacy

This site uses **Okur Analytics**, a self-hosted, privacy-friendly reading analytics tool built for technical writing.

What is measured:
- Page paths, referrer hostnames, UTM campaign tags, country code, and broad device/browser/OS categories.
- Reading depth on articles: active time with the tab open, scroll depth, whether the end of an article was reached, and time spent per article section.
- Explicit interactions on selected interactive controls (such as dataset downloads or copy-snippet clicks).

What is never collected or stored:
- No cookies, no cross-site identifiers, and no localStorage tracking IDs.
- IP addresses are never stored or logged. Daily visitor counts use a SHA-256 hash salted with a random key that rotates and is deleted every UTC day.

Opt out:
Visit any page on this site with `?notrack=1` appended to the URL to store an opt-out flag in your browser. Visit with `?notrack=0` to re-enable.
```

## 5. Creating the Read-Only Role on PostgreSQL / Neon

Run these SQL statements once on your production database so your local `/dashboard` connects with read-only permissions and zero access to daily salts:

```sql
CREATE ROLE okur_reader LOGIN PASSWORD 'replace-with-strong-password';
GRANT CONNECT ON DATABASE neondb TO okur_reader;
GRANT USAGE ON SCHEMA public TO okur_reader;
GRANT SELECT ON TABLE sites, pageviews, events TO okur_reader;
```

Then put the `okur_reader` connection string in your local `apps/collector/.env.local` as `DATABASE_READONLY_URL` alongside `OKUR_DASHBOARD=1`.
