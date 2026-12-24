<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/hero-dark.webp"><img src="./docs/images/hero-light.webp" width="100%" alt="Know who actually read your essay. A lantern stands on the ground, and its light falls into the rock below."></picture>
</p>

<p align="center">
  <a href="https://sezergumus.github.io/okur/"><b>Website</b></a> &nbsp;·&nbsp;
  <a href="#run-it"><b>Run it</b></a> &nbsp;·&nbsp;
  <a href="./docs/integration.md"><b>Add it to your site</b></a> &nbsp;·&nbsp;
  <a href="./docs/self-hosting.md"><b>Self-hosting guide</b></a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/okur"><img src="https://img.shields.io/npm/v/okur?style=flat-square&label=npm&labelColor=17140d&color=f5dc6a" alt="npm version"></a>
  <a href="https://github.com/Sezergumus/okur/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Sezergumus/okur/ci.yml?branch=main&style=flat-square&label=tests&labelColor=17140d&color=f5dc6a" alt="Test status"></a>
  <img src="https://img.shields.io/badge/tracker-under_3_KB-f5dc6a?style=flat-square&labelColor=17140d" alt="The tracker is under 3 KB">
</p>

# Okur

A pageview is counted the moment a tab opens. Okur tells you what happened next: who read to the end, who skimmed, and which section made people slow down.

It is made for technical blogs, runs on your own server with PostgreSQL, and uses no cookies.

<picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/overview-dark.webp"><img src="./docs/images/overview-light.webp" width="100%" alt="The Okur overview. Yellow bars below the ground are views that were read to the end. Outlined and ruled bars above it left early or skimmed."></picture>

Everything in the dashboard hangs on that ground line. What was read goes below it. What was not stays on the surface.

| Mark | What happened |
| :-- | :-- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/read-dark.svg"><img src="./docs/images/read-light.svg" width="20" alt="Yellow square"></picture>&nbsp;&nbsp;**Read** | Reached the end, and spent long enough to have read it |
| <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/skimmed-dark.svg"><img src="./docs/images/skimmed-light.svg" width="20" alt="Ruled square"></picture>&nbsp;&nbsp;**Skimmed** | Reached the end, but too fast |
| <picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/left-dark.svg"><img src="./docs/images/left-light.svg" width="20" alt="Empty square"></picture>&nbsp;&nbsp;**Left early** | Never reached the end |

"Long enough" is 40% of the time the article takes at 230 words a minute. For 1,000 words that is about 1 minute 44 seconds, counted only while the tab is open and the reader is active. You can set the reading speed for each site.

## What you can see

**Where readers slow down.** Each shaft is one section of the article. The deeper it goes, the longer people stayed.

<picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/sections-dark.webp"><img src="./docs/images/sections-light.webp" width="100%" alt="Four sections of an article drawn as shafts in the rock. The deepest one, lit by a lantern, held readers for 52 seconds."></picture>

<table>
  <tr>
    <td width="50%" valign="top"><b>What gets finished.</b> Your articles, by how many people read them to the end.<br><br><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/articles-dark.webp"><img src="./docs/images/articles-light.webp" width="100%" alt="A list of articles with the share of views that were read"></picture></td>
    <td width="50%" valign="top"><b>Who sends real readers.</b> A source can bring many clicks and few readers.<br><br><picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/sources-dark.webp"><img src="./docs/images/sources-light.webp" width="100%" alt="A list of traffic sources with the share of views that were read"></picture></td>
  </tr>
</table>

**Who was here today.** Each visitor gets a made-up name and face that last one day.

<picture><source media="(prefers-color-scheme: dark)" srcset="./docs/images/readers-dark.webp"><img src="./docs/images/readers-light.webp" width="100%" alt="Six recent visitors with drawn portraits, their made-up names and what each one read"></picture>

There are also custom events, campaigns, countries and devices, filters you can click, `Ctrl K` search, CSV and JSON export, and share links that show results without showing visitors. The pictures use sample data.

## Run it

You need Docker. This starts PostgreSQL and Okur from the published image:

```bash
mkdir okur && cd okur
curl -o compose.yml https://raw.githubusercontent.com/Sezergumus/okur/main/docker/compose.yml
echo "OKUR_DASHBOARD_PASSWORD=choose-a-strong-password" > .env
docker compose up -d
```

Open `http://localhost:3000/login` and add your first site. Before you put it on the internet, read the [self-hosting guide](./docs/self-hosting.md): it covers database passwords, HTTPS, backups and old data.

Prefer Vercel? Bring a PostgreSQL URL and follow [these steps](./docs/self-hosting.md#production-deployment-vercel--neon).

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FSezergumus%2Fokur&root-directory=apps%2Fcollector&project-name=okur-analytics&repository-name=okur-analytics&env=DATABASE_URL,OKUR_DASHBOARD_PASSWORD&envDescription=Standard%20PostgreSQL%20URL%20and%20a%20password%20to%20unlock%20the%20remote%20dashboard)

## Add it to your site

Add one script tag:

```html
<script defer src="https://analytics.example.com/okur.js" data-site="my-blog"></script>
```

Mark the article, so Okur knows where it starts and ends:

```html
<article data-okur-article>
  <!-- your article -->
  <div data-okur-end></div>
</article>
```

For React and Next.js there is an npm package:

```bash
npm install okur
```

```tsx
import { OkurScript, OkurArticle, OkurEnd } from "okur/next";

// app/layout.tsx
<OkurScript site="my-blog" endpoint="https://analytics.example.com/api/e" />

// your article page
<OkurArticle>
  {children}
  <OkurEnd />
</OkurArticle>
```

The [integration guide](./docs/integration.md) has custom events, section tracking and text for your privacy page.

## Privacy

- No cookies, and no ID that follows a reader from one day to the next.
- IP addresses are never stored. Visitors are counted with a hash whose secret key changes every UTC day.
- Readers can opt out with `?notrack=1`. Do Not Track and Global Privacy Control are respected when you turn that on.
- The data stays in your own database.

## More

| Page | What is in it |
| :-- | :-- |
| [Self-hosting](./docs/self-hosting.md) | Docker, Vercel, managing sites, backups, deleting old data |
| [Integration](./docs/integration.md) | Snippets for HTML, Astro and Next.js, events, privacy text |
| [Development](./docs/development.md) | How it is built, running it locally, tests |
| [Contributing](./CONTRIBUTING.md) | Rules for pull requests, and the [CLA](./CLA.md) |
| [Security](./SECURITY.md) | How to report a problem |
| [Changelog](./CHANGELOG.md) | What changed in each release |

The tracker in `packages/tracker` is [MIT](./packages/tracker/LICENSE). Everything else is [AGPL-3.0](./apps/collector/LICENSE).

<p align="center">Okur is the sister of <a href="https://github.com/Sezergumus/koru-uptime">Koru Uptime</a>.<br><b>Koru guards, Okur reads.</b></p>
