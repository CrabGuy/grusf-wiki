# GRUSF Wiki

Private wiki of the **Gruppo Universitari San Frediano**: how to host events, what to check before
organising one, the kinds of events we run, and the minutes of our meetings (_verbali_).

It replaces our old DokuWiki with a modern UI (Material Design 3, [Rosé Pine Dawn](https://rosepinetheme.com/)
palette) while **keeping the data in DokuWiki's own format**, so the old content can be imported as-is and
exported back at any time.

- **Frontend**: SvelteKit 3 + Svelte 5, built as a static single-page app and hosted on GitHub Pages.
- **Backend**: Supabase only (serverless): Auth, Postgres, Storage and Edge Functions.
- **Code** is public (MIT). **Content and users** live only in the private Supabase project.

## Features

- Login with **username + password**; no public sign-up.
- Two roles: **members** read and edit everything; **admins** can also manage accounts.
- **Meeting minutes first**: "Scrivi il verbale di oggi" creates a ready-made page
  (`verbali:YYYY-MM-DD_rt`, same heading and `**PRESENTI**:` line as the existing minutes) with the previous
  meeting's attendees already filled in.
  If the minutes for today already exist, the same button reopens them; "Di un altro giorno" (and the **+** next
  to Verbali) asks for the meeting day first, for minutes written up later.
  The date shown and used for sorting is the one written in the first lines of the page (heading or the next two lines: `27 ottobre 2026`,
  `**VERBALE RT MARTEDÌ 27 OTTOBRE 2026**`, `Data: 27/10/2026`), so editing it there changes it; pages without one
  use the date in their id. Dates are read once per revision and cached on the device.
- Editor with toolbar, live preview, automatic list continuation, Tab indent, Ctrl+S / Ctrl+B / Ctrl+I / Ctrl+K,
  **paste or drag images** to upload them, and local draft autosave.
- **Instant, offline-friendly saving**: a save shows up right away and syncs in the background. Without a
  connection, changes wait on the device (even across reloads) and are sent when it comes back. If two people
  edit the same page, changes in different places are merged automatically; only edits to the same lines
  ask which version to keep (or let you merge by hand).
- Full DokuWiki syntax rendering (headings, tables with col/rowspan, lists, links, media, footnotes, code,
  `<note>` boxes...).
- Full-text search (Italian stemming), instant title search (Ctrl+K or `/`), namespace index, recent changes,
  page history with diff and one-click restore.
- Admin page: type names (one per line) and get accounts with readable passwords like `gatto-luna-pane-42`,
  plus a ready-to-paste WhatsApp message for each person. Reset passwords and promote admins in one click.
  It also shows the space used on the free plan and when the keep-alive ping last ran.
- **Light on storage and data**: photos are reduced to 2560 px (JPEG, or WebP when transparent) in the
  browser before upload, files over 20 MB are refused, and pages show 1600 px copies of large images.
  `npm run shrink-media` does the same for images already stored (names unchanged; originals kept in `backup/`).

## How it works

```
Browser (static SvelteKit app on GitHub Pages)
   │  Supabase JS client, user JWT
   ├── Auth ............ username → `<username>@users.grusf.wiki` synthetic e-mail, password
   ├── Postgres ........ profiles (role), pages (index + full-text search), page_changes
   ├── Storage `wiki` .. private bucket = a DokuWiki data/ folder:
   │                       pages/<ns>/<page>.txt     current text
   │                       attic/<ns>/<page>.<rev>.txt.gz   every revision
   │                       meta/<ns>/<page>.changes  DokuWiki changelog
   │                       media/<ns>/<file>         images and attachments
   │                       cache/media/<ns>/<file>.webp  web-size copies of large images
   └── Edge Functions
         wiki  ......... saves a page: writes pages/ + attic/ + meta/ and updates the index
         admin ......... create/reset/delete users, change roles, rebuild the index
```

Saving is local-first (`src/lib/sync.svelte.ts`): the editor puts the change in an outbox in
`localStorage` and the app immediately shows that version everywhere (page, lists, index). A background worker
sends the outbox to the `wiki` function in order, one browser tab at a time (Web Locks), retrying with backoff
when offline. Each save carries the revision and the text it started from; when the page changed online in the
meantime the function answers 409 and the client does a line-based three-way merge (`src/lib/merge.ts`) and
sends the result, or asks the user when both sides touched the same lines. Images still upload directly.

Security model:

- Every table and the bucket have **Row Level Security**: anonymous visitors can read nothing.
- Logged-in members can read everything and upload media; page writes go through the `wiki` function so
  history is never lost.
- User management uses the service key **inside the edge function only**, after checking the caller is an admin.
- The publishable key in the website is public by design. The secret key stays in your `.env`
  (git-ignored) and in Supabase.

## Set up from scratch

Requirements: Node 22.18+ and a free [Supabase](https://supabase.com) account. Everything else is installed by `npm install`
(including the Supabase CLI).

```bash
git clone https://github.com/<you>/grusf-wiki && cd grusf-wiki
npm install

# 1. Supabase project (or create it from the dashboard)
npx supabase login
npx supabase orgs list
npx supabase projects create grusf-wiki --org-id <org-id> --region eu-central-1 --db-password '<strong password>'
npx supabase link --project-ref <project-ref>

# 2. Database, storage bucket, policies, edge functions, auth settings (sign-ups disabled)
npm run deploy:backend
npm run config:push

# 3. Keys -> .env  (copy .env.example)
npx supabase projects api-keys --project-ref <project-ref>

# 4. First administrator (prints the password)
npm run create-admin -- mario.rossi "Mario Rossi"

# 5. Optional: load the sample content
npm run import:sample

# 6. Run locally
npm run dev
```

### Publish on GitHub Pages

1. Push the repository to GitHub.
2. **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions → Variables**: add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
4. Every push to `main` rebuilds the site (`.github/workflows/deploy.yml`).
5. In `supabase/config.toml`, set `site_url` to your Pages URL and run `npm run config:push`.

### Keep the project awake

Free Supabase projects are paused after 7 days without database activity. The static site on GitHub Pages
doesn't touch the database by itself, so a job on [cron-job.org](https://cron-job.org) calls the
`ping()` database function (it updates one row in `keepalive`):

1. Create a free account on cron-job.org, then **Settings → API → Create API key**.
2. Put it in `.env` as `CRONJOB_API_KEY=...` and run `npm run keepalive`.

The script creates (or updates) the job "GRUSF wiki keep-alive", which runs every 2 hours at a random minute
(picked again each time you run the script; a single daily ping turned out not to be enough) and e-mails the
cron-job.org account if it fails twice in a row. The admin page shows when the last ping arrived.

Optional: to deploy migrations and functions automatically on push, add the variable `SUPABASE_PROJECT_REF`
and the secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` (`.github/workflows/supabase.yml`).

## Importing the real DokuWiki data

Copy the old DokuWiki folder (the one with `data/` and `conf/`, or `data/` with `users.auth.php` next to it) into
`dokuwiki/` in this repo (git-ignored, like `*.tar` archives), then:

```bash
npm run import -- path/to/dokuwiki --dry-run   # just count the files
npm run import -- path/to/dokuwiki             # upload pages, media, history; rebuild the index
npm run import -- path/to/dokuwiki --users     # ...and create accounts from users.auth.php
npm run import -- path/to/dokuwiki --users --replace   # wipe the current content first (exact copy)
```

- Pages, media, old revisions (`attic/`, `media_attic/`), changelogs and page metadata (`meta/`, `media_meta/`)
  keep their exact DokuWiki paths. DokuWiki's own search index, cache and the cookie salt are not uploaded.
- `--replace` deletes the wiki's current pages, media and history before uploading (run `npm run export` first
  if you want a copy), and accounts that already exist take the DokuWiki password and name (admins stay admins).
- With `--users`, bcrypt passwords (the DokuWiki default) are kept, so people log in with their old password.
  Members of the `admin` group become admins. Accounts with older hash formats get a new password, printed at the end.
- Large images get a web-size copy (`cache/media/<path>.webp`, max 1600 px) so pages load fast; the original in
  `media/` is never changed and opens on click. New uploads get one in the browser. The import makes them; for files
  added another way run `npm run thumbs`.
- Already uploaded files to the bucket by hand (Supabase dashboard → Storage)? Use **Utenti → Ricostruisci l'indice**.

`sample-data/dokuwiki/` shows the expected layout. Its content is made up.

## Backup / export

```bash
npm run export            # -> backup/<date>/data/  (a plain DokuWiki data folder)
```

`backup/` is git-ignored. The content never goes into the repository.

## Development

```bash
npm run dev        # http://localhost:5173
npm run check      # type check
npm run build      # static build in build/
```

| Path | What |
| --- | --- |
| `src/lib/dokuwiki.ts` | DokuWiki markup → safe HTML renderer |
| `src/lib/wiki.svelte.ts` | data access, page index, meeting template |
| `src/lib/components/Editor.svelte` | the editor |
| `src/routes/` | pages: `w/` view, `edit/`, `history/`, `verbali/`, `admin/`, ... |
| `src/app.css` | Material 3 tokens mapped to Rosé Pine Dawn |
| `supabase/migrations/` | schema, RLS policies, storage bucket, search function |
| `supabase/functions/` | `wiki` and `admin` edge functions, shared DokuWiki core |
| `scripts/` | `import`, `export`, `create-admin` |
| `sample-data/dokuwiki/` | example DokuWiki installation (fake content) |

To change texts (e.g. the meeting template), see `meetingTemplate()` in `src/lib/wiki.svelte.ts`.
