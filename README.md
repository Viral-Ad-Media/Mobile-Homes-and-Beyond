# Mobile Homes and Beyond — Next.js + Neon + Better Auth

A rebuild of mobilehomesandbeyond.com (formerly WordPress) in Next.js 16. The
content lives in Neon Postgres, and a small `/admin` area protected by
Better Auth lets you edit it.

## What's where

| Path | What it is |
| --- | --- |
| `app/` | Public site (home, blog, posts, pages and categories at the original WordPress URLs) and `/admin` |
| `lib/content.ts` | Reads content from Neon, or from `content/site.json` when no `DATABASE_URL` is set |
| `lib/auth.ts` | Better Auth with email and password. There is no public sign-up: only the first account, matching `ADMIN_EMAIL`, can be created |
| `db/schema.sql` | Tables for content and for Better Auth (mirrored in `lib/db/schema.ts`) |
| `content/site.json` | All posts and pages, imported from the WordPress database. It seeds Neon |
| `public/wp-content/uploads/` | Original images at their original paths |
| `scripts/import-wordpress.mjs` | WordPress SQL dump → `content/site.json` |
| `scripts/db-setup.mjs` | Creates the tables and loads `content/site.json` into the database |
| `next.config.ts` | Redirects old and hacked URLs; adds WordPress-style trailing slashes |
| `app/[slug]/layout.tsx` | Applies redirects added in Rank Math SEO → Redirections, and outputs post schema |

## Environment variables

Copy `.env.example` to `.env.local` (or set these in your host, e.g. Vercel):

- `DATABASE_URL`: the Neon connection string (Neon console → project
  **mobile-homes-and-beyond** → Connect)
- `BETTER_AUTH_SECRET`: a long random string (`openssl rand -base64 32`)
- `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL`: the public URL, `https://www.mobilehomesandbeyond.com`
  (the www host is the primary domain in Vercel; the bare domain redirects to it). `NEXT_PUBLIC_SITE_URL`
  is optional: without it, canonical tags, the sitemap and robots.txt use the address in
  `content/site.json`. A `*.vercel.app` value is ignored so search engines only see the real domain.
- `ADMIN_EMAIL`: the email allowed to create the admin account
- `BLOB_READ_WRITE_TOKEN` (optional but recommended): a Vercel Blob store for
  media uploads. With it, uploads go straight from the browser to Blob in parts,
  so files over 4 MB (up to 500 MB) work. Without it, uploads are saved to
  `public/uploads/`, which only works in local development.
- `RESEND_API_KEY` and `EMAIL_FROM` (optional): turn on “Lost your password?”
  emails through Resend. `EMAIL_FROM` must be an address on a domain verified
  in Resend, e.g. `Mobile Homes and Beyond <noreply@mobilehomesandbeyond.com>`.

## Run / deploy

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # runs db:setup (tables + content, if missing) then next build
npm start
```

`npm run build` creates the tables and loads any posts that aren't in the
database yet, so the first deploy fills an empty Neon database. It never
overwrites rows that already exist, so edits made in `/admin` survive later
deploys.

## Admin

1. Deploy with the environment variables above.
2. Visit `/admin/setup/` and create your account using the `ADMIN_EMAIL` address. This works only once.
3. Sign in at `/admin/login/` (or `/wp-login.php`).

The admin is laid out like WordPress (`app/admin/`, our own code and styles):

| Menu | What you can do |
| --- | --- |
| Dashboard | At a Glance, Rank Math overview, recent activity, Quick Draft |
| Posts / Pages | List with status filters, search, sorting, Quick Edit, Bulk Edit (status, categories, tags, table of contents), trash and restore |
| Editor | Classic Visual/Text editor, Add Media, affiliate product boxes, galleries, columns, buttons, a Table of Contents on/off switch, scheduling, visibility, autosave every minute, and revisions you can compare and restore |
| Rank Math box | Focus keywords, the score out of 100 with every test explained, Google snippet preview, canonical URL and noindex |
| Media | Grid and list library, bulk delete, uploads (large files through Vercel Blob), and crop, rotate, flip and scale (saved as a new file) |
| Products | Saved affiliate products: image, link, price, rating, badge, pros, layout and color, with a live preview |
| Appearance | Menus (header with dropdowns, footer) and footer Widgets |
| Users | Administrator, Editor, Author, Contributor and Subscriber roles |
| Tools | Import a WordPress XML or JSON export; export as WordPress XML or JSON |
| Settings | Site title, tagline, posts per page, search engine visibility |
| Rank Math SEO | SEO Analyzer across all posts, Redirections (301/302/307/410), Titles & Meta |

The SEO score is computed by `lib/seo/analyze.ts`, which follows Rank Math's
tests and weights. `npx tsx scripts/seo-audit.ts` prints every post's score from
`content/site.json`.

## Re-importing from WordPress

```bash
npm run import:wp -- path/to/database.sql          # writes content/site.json
npm run db:setup -- --reset-content                # overwrites DB content (loses /admin edits)
```

The importer parses the dump as text without running any of it. It keeps
published posts and pages, fixes old internal links, renders TablePress and
Elementor content, and sanitises every body.

## Security note

The old WordPress install was compromised: it had malicious `mu-plugins`, fake
proxy folders and a replaced `sitemap.xml`. None of that code is in this
project. Rotate the hosting, WordPress and database passwords.

## Automation API

`/api/automation` is a small JSON API for scheduled jobs: list and read articles, add affiliate products, update an article body, save a new draft, and refresh cached pages. It is off until `AUTOMATION_TOKEN` is set (32+ characters, `openssl rand -hex 32`); callers send `Authorization: Bearer <token>`.

It never publishes, unpublishes, deletes or renames anything. Body updates return the previous body, and a body more than 40% shorter than the current one is refused unless `allowShrink` is sent. The routes are listed at the top of `lib/automation/handler.ts`, which is the same file in every site in the network; `lib/automation/site.ts` holds what is specific to this site.
