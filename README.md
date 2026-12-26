# rorymax.ca

My personal website! Showcasing my research, projects, experiences, and insights.

Built with Astro.

Simple design, limited colour scheme, no obtrusive animations.

Under construction.

## Running/Commands

```sh
npm install
npm run dev
npm run check
npm run spell
npm run build
npm run preview
npm run lighthouse
```

## Deploying

Cloudflare Pages deploys two branches automatically:

| Branch | Site | Pages settings |
|---|---|---|
| `staging` | `staging.personal-site-273.pages.dev` | Preview |
| `main` | `rorymax.ca` | Production |

Staging has its own database and Discord bot. To try commits on staging before they go live:

```sh
git push origin HEAD:staging   # current branch to staging
git switch main
git merge feat/my-feature
git push origin main           # then live
```

## Content Collections (Blog, Research, Projects)
Astro content collections are used for blog posts, projects, and research. So md/mdx is used to write pages, that are automatically built and references and such are all attached.

Below, the frontmatters should be correct, but when in doubt check `src/content.config.ts` for the proper fields.

Dates are always written `YYYY-MM-DD` (anything else fails the build) and shown like `Dec 20, 2026`.

Visibility flags (available on all three collections, both default to `false`):
- `unlisted: true` — still builds a page at its URL, but omitted from listings, homepage, related links, `/rss.xml`, and the sitemap. Also marked `noindex` for search engines.
- `hidden: true` — omitted from production builds entirely (still visible locally in `npm run dev`).

### New pages

```sh
npm run new:blog -- "Post title"
npm run new:project -- "Project title"
npm run new:research -- "Research title"
```

Creates a blank page with every frontmatter field, today's date, and a file name made from the title. New pages start with `hidden: true`, so they only show in `npm run dev` until that is changed to `false`.

### Blog Posts - `src/content/blog/`

```md
---
title: 'First post'
description: 'New site!'
pubDate: 2026-12-20
tags:
  - 'Web development'
pinned: true
unlisted: false
hidden: false
heroImage: '../../assets/FILENAME.png'
projects:
  - 'example-project'
research:
  - 'example-research'
blogs:
  - 'example-post'
updates:
  - date: 2026-12-21
    note: 'What changed in this edit'
---
```

Only `title`, `description`, and `pubDate` are required.

### Projects - `src/content/projects/`

```md
---
title: 'Example Project'
description: 'Summary'
status: 'active' # active | completed | experimental | inactive | archived
startDate: 2026-12-20
tags:
  - 'Software'
thumbnail: '../../assets/FILENAME.png'
links:
  - label: 'GitHub'
    url: 'https://github.com/Incandescent-Turtle'
projects:
  - 'example-project'
research:
  - 'example-research'
blogs:
  - 'example-post'
updates:
  - date: 2026-12-21
    note: 'What changed'
unlisted: false
hidden: false
---
```

Only `title`, `description`, and `status` are required.

### Research - `src/content/research/`

```md
---
title: 'Example Research'
description: 'Summary'
startDate: 2026-12-20
tags:
  - 'Computing'
collaborators:
  - 'Example Collaborator'
links:
  - label: 'Paper (PDF)'
    url: 'https://example.com/paper.pdf'
projects:
  - 'example-project'
research:
  - 'example-research'
blogs:
  - 'example-post'
updates:
  - date: 2026-12-21
    note: 'What changed'
unlisted: false
hidden: false
---
```

Only `title` and `description` are required.

### Related pages

The related sections at the bottom of blog posts, projects, and research are generated automatically. If A links to B anywhere in its text: B is listed on A, and A is listed on B.

To connect pages without a link in the text, use the `projects`, `research`, and `blogs` frontmatter fields.

Unlisted pages are only listed when added by hand in frontmatter and not generated from simple links

The build fails if a page lists a related page that doesn't exist or is hidden!

### Broken links

The build also fails if a `<Link>` or a link in a post goes to a page or file that isn't on the site.

Links to other sites are checked at the end of each build too. They throw a warning, instead of blocking build (cause if they are down temporarily we don't want that bricking our deploy). Sites that block automated requests, like LinkedIn, are skipped (links giving a code meaning login required or being blocked for bots are ignored and assumed to be working).

## Site data (`src/content/site-data.yaml`)

For content that is meant to be manually changed/updated easily. The homepage highlights and photos, a changelog, that sort of thing. All in one file. It is the place to change site content. Nothing automatic here.

```yaml
homepage:
  portrait:                           # optional, photo beside the intro
    image: ../assets/photos/me.jpg
    alt: Describe the photo
    caption: Shown under the photo
  highlights:
    - title: Some project
      description: One plain sentence.
      link: /projects/some-project/   # optional, can be another site
      current: true                   # optional
  photos:
    - image: ../assets/photos/FILENAME.jpg
      alt: Describe the photo
      caption: Shown under the photo

changelog:
  - date: 2026-12-22
    text: Added a guestbook.
    link: /guestbook/                 # optional
```

- Homepage photos are resized and cropped during the build, so the originals can be any size
- `changelog` is shown on `/changelog`, and is for changes to the site itself that a visitor would notice
- To add a new section, add it to the `site` collection in `src/content.config.ts`

## Content Features

- **LaTeX math:** `$x^2$` inline and `$$...$$` for display equations (rendered at build time with KaTeX).
- **Footnotes:** standard `[^1]` inline with `[^1]: Note text.` at the bottom of the file.
- **Captioned figures (`.mdx` only):**
  ```mdx
  import Figure from '../../components/Figure.astro';
  import photo from '../../assets/photo.png';

  <Figure src={photo} alt="Description" caption="Caption text" />
  ```

## Theme
There are three themes: light, charcoal, and forest. By default the site follows the system setting (light or charcoal). The header dropdown (`src/components/ThemeSelect.astro`) overrides it and saves the choice in the browser.

- **Adding a theme:** add another `:root[data-theme='...']` block and an `<option>` with the same value.

## Disabling CSS

The footer has a "Disable CSS" button (`src/components/CssToggle.astro`) that shows the site as plain HTML! Nifty little easter egg.

## OpenGraph (og) Image on for social link previews

Every page gets its own image for social media link previews, with its title on it, drawn automatically during the build:

- `src/lib/og-pages.ts` finds the pages
- `src/lib/og-image.ts` draws the image
- `src/pages/og-image.png.ts` is the home page's image, which has the tagline from `src/consts.ts`

To see them all, run `npm run dev` and open `/dev/og-preview` (it isn't part of the live site), just a cool lil preview to see all the images. Titles that are too big for the cards should throw an error, though.

## Dev pages

Any page in `src/dev/` shows up at `/dev/<file name>` in `npm run dev`, and never on the live site. `/dev` lists them all. Links on them aren't checked. Restart the dev server after adding one.

## Search & Filtering

`/blog`, `/projects`, and `/research` use `<FilterableList>` (`src/components/FilterableList.astro`) for automatic client-side search and filtering (hidden when JS is disabled):

- **Search:** search over titles, descriptions, dates, tags, and filter values, with a **Relevance / Date** sort toggle (Relevance is title match, description, and then metadata)
- **Filter buttons:** auto-generated from each collection's entries and synced to URL query params
- **Adding a new filter group:** include the attribute in `filters: { ... }` on each entry and add a `{ key, label, order?, format?, multiple? }` spec to `filterBy` on `<FilterableList>`.

## Guestbook backend

`functions/` holds Cloudflare Pages Functions.

`/api/guestbook` saves submissions to a D1 database as `pending`, and returns the approved ones.

The guestbook page fetches the approved entries from `GUESTBOOK_URL` when the site builds. On Cloudflare, the build fails if it can't. In dev, the guestbook would just be empty.

`npm run dev` only runs the pages. To use the guestbook locally, run the backend too:

```sh
npm run dev:all
```

This sets up a local database with some sample entries, and runs the API at `localhost:8788` next to `npm run dev`, which gets its entries from there and sends the form there. `npm run dev:backend` runs just the backend.

### Database changes

Run migrations with:

```sh
npm run db:local
npm run db:staging
npm run db:live
```

### Closing the guestbook

Set `guestbookOpen` to `false` in `site-settings.json` and deploy. The page then only says that the guestbook is closed, the footer link is gone, and the API refuses new messages. Nothing is deleted, and entries can still be approved or removed from Discord.

### Discord

New entries are posted in a Discord channel, and approved or rejected with buttons (each asks for confirmation) that move them between channels:

| Channel | What's in it | Buttons |
|---|---|---|
| `incoming` | waiting for approval | Approve, Reject |
| `approved` | shown on the site | Remove |
| `rejected` | rejected or removed | Approve |
| `spam` | caught by a honeypot (a hidden field only bots fill in), on either form | |
| `contact` | contact form messages | |

- The site rebuilds when an entry is added to or removed from `approved`
- If Discord is down, entries are still saved. They are posted along with the next entry, or when I use the `/guestbook` command, which also shows how many entries there are
- Only my account can use the buttons and commands
- Channel names are set in `discord.json`, with separate categories for the live site and local development

### Setup

1. Create a D1 database bound as `DB`, and run migrations (see [Database changes](#database-changes))
2. Create a Discord app, and add its bot to the server. Create the categories and channels from `discord.json`, where the bot can view channels, send messages and embed links
3. Create a Pages deploy hook, then set these in the Cloudflare Pages settings:
   - Secret: `IP_SALT` (any long random text), `DISCORD_BOT_TOKEN`, `DEPLOY_HOOK_URL`
   - Not secret: `DISCORD_PUBLIC_KEY`, `DISCORD_SERVER_ID`, `DISCORD_USER_ID` (me), `SITE_ENV` (`live`, or `dev` for staging), `GUESTBOOK_URL` (`https://rorymax.ca/api/guestbook`, or the staging site's)
4. Deploy with the guestbook closed (see above). The build gets entries from the live API, which doesn't exist until this first deploy
5. Set the Discord app's Interactions Endpoint URL to `https://rorymax.ca/api/discord`, and register the `/guestbook` and `/contact` commands through Discord's API
6. Open the guestbook, and deploy again

## Contact form

`/api/contact` saves messages from `/contact` to the same database, and posts them in the `contact` channel on Discord.

If Discord is down, the message is still saved. It is posted along with the next contact message, or when I use the `/contact` command, which also shows how many messages there are. Locally, messages are printed by `npm run dev:backend` instead.

## RSS feed

An RSS feed is generated automatically at `/rss.xml` from everything in `src/content/blog/` (see `src/pages/rss.xml.js`). It is linked in `src/components/BaseHead.astro` so feed readers can pick it up automatically.

## Lighthouse & Accessibility

Automated audits are configured via `@lhci/cli` in `.lighthouserc.mjs`:

```sh
npm run lighthouse
```

This builds `dist/`, serves it locally, and asserts thresholds across generated pages (reports are written locally to `.lighthouseci/`). Pages marked `noindex` (unlisted entries and the 404) are skipped. Current scores across all routes:

- **Performance:** 100
- **Accessibility:** 100
- **Best Practices:** 100
- **SEO:** 100
