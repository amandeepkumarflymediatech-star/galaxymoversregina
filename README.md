# Galaxy Movers Regina — Next.js App Router Project & Content Export

Converted from `https://galaxymoversregina.ca/` into a complete Next.js 15 App Router + TypeScript project with **MySQL** (`mysql2`) persistence and **Nodemailer** email support for booking/quote and contact forms.

## Quick Start

1. Copy `.env.example` to `.env.local` and fill in your **MySQL** and **SMTP** credentials:
   ```bash
   # MySQL
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=your_mysql_password
   MYSQL_DATABASE=galaxymoversregina

   # Nodemailer SMTP
   SMTP_HOST=smtp.office365.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=galaxymoversregina@outlook.com
   SMTP_PASS=your-smtp-password
   MAIL_FROM="Galaxy Movers Regina <galaxymoversregina@outlook.com>"
   MAIL_TO=galaxymoversregina@outlook.com
   MAIL_SEND_AUTO_REPLY=true
   # Admin Panel (/admin)
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=change-this-strong-password
   ADMIN_SESSION_SECRET=change-this-random-32-char-secret-key
   ```
2. Create tables and seed all 94 pages, site globals, and redirects into MySQL:
   ```bash
   npm run db:seed
   ```
3. Run locally:
   ```bash
   npm run dev
   ```
4. Open `/admin` to manage **Blogs** (create/edit/delete + image upload), **SEO Metadata & JSON-LD** for any page, **Global Header & Footer Scripts** (`<head>`, body top, footer), and **Leads & Bookings**.
5. Production build & start:
   ```bash
   npm run build
   npm start
   ```

> **Note:** Pages read from MySQL (`site_pages`) when MySQL is configured and automatically fall back to `content/runtime/` JSON if MySQL is not configured. All quote/booking (`POST /api/quote/`) and contact (`POST /api/contact/`) submissions are stored in `lead_submissions` and emailed via Nodemailer.

## Summary

- **Total Crawled URLs:** 105 (all returned HTTP 200; 5 redirected to canonical routes)
- **Unique Canonical Routes:** 94
  - `home`: 1 (`/`)
  - `core`: 7 (`/about-us`, `/get-a-quote`, `/contact-us`, `/faqs`, `/licensee`, `/insurance-and-policy-claims`, `/thank-you`)
  - `service`: 25 (`/house-removal`, `/commercial-moving`, `/piano-moving`, etc.)
  - `location`: 26 (`/movers-in-yorkton`, `/movers-in-weyburn`, `/upland`, etc.)
  - `locations-directory`: 1 (`/locations`)
  - `blog-index`: 1 (`/blog`)
  - `blog-category`: 6 (`/blog?category=...`)
  - `blog-post`: 27
- **Downloaded Static & Media Assets:** 294 files in `public/` (246 images, 46 CSS files, 2 JS files)

## Directory Layout

- `pages-index.json` — Master index of all 94 unique routes and 105 crawled URLs with counts and file pointers.
- `content/site-globals.json` — Shared header topbar, full navigation/dropdown tree, footer columns, floating WhatsApp CTA, homepage customer reviews, Google Analytics ID (`G-4EYNH2W5T4`), Google Fonts, and Cloudflare Turnstile sitekey (`0x4AAAAAAGhDFeKEsUoPWhNj`).
- `content/pages/<slug>.json` — Structured JSON per route (`seo`, `headings`, `blogMeta`, `sections`, `faqs`, `forms`, `media`, `links`, `assets`, `mainHtml`, `wordCount`).
- `content/markdown/<slug>.md` — YAML frontmatter + Markdown content per route.
- `seo/robots.txt`, `seo/sitemap.xml`, `seo/llms.txt` — Original SEO & discovery files.
- `seo/seo-manifest.json` — Complete SEO metadata, OpenGraph, Twitter Cards, JSON-LD schemas, and audit flags across all 94 routes.
- `seo/nextjs-metadata-map.json` — Ready-to-use Next.js App Router `Metadata` objects and `jsonLd` payloads keyed by route (`88` non-query routes).
- `seo/redirects.json` — Observed HTTP redirects (`/belle-plaine` -> `/movers-in-belle-plaine`, plus 4 `*/contact-us` redirects) for `next.config`.
- `public/` — All downloaded media, CSS, and JS files preserving exact `/assets/...` paths so `public/` can be copied directly into a Next.js project.
- `media-manifest.json` — Inventory of all 294 downloaded assets (`url`, `publicPath`, `localPath`, `contentType`, `bytes`, `category`, `referencedBy`).
- `raw-html/` — Exact raw HTML snapshot of every crawled URL.

## Key SEO & Migration Notes

1. **JSON-LD Domain Typo on Inner Pages:** 88 inner pages reference `https://galaxymovers.ca/` (and `https://galaxymovers.ca/assets/images/common/galaxy-movers-regina-logo.png`, which fails DNS/fetch) inside `<script type="application/ld+json">`. Replace with `https://galaxymoversregina.ca/` when building Next.js JSON-LD.
2. **Duplicate OG/Twitter Tags in `<body>`:** The legacy PHP site emits `<meta property="og:*">` and `<meta name="twitter:*">` inside `<body>` in addition to `<head>`, and 27 blog posts have an empty `<meta property="og:image" content="">` in `<head>` (falling back to `/assets/images/social-share.png` in `<body>`). `seo/nextjs-metadata-map.json` already merges these cleanly.
3. **Blog Category Routes & Duplicate Titles:** `/blog` and its 6 `/blog?category=...` filter pages share the same `<title>` and `<meta name="description">`.
4. **Missing H1:** `/locations` has 0 `<h1>` tags in the source HTML.
5. **Forms & Anti-Spam:** Forms post to `/api/quote-form.php` and `/api/contact-form.php` with Cloudflare Turnstile (`0x4AAAAAAGhDFeKEsUoPWhNj`). In Next.js, re-implement these as Route Handlers (`app/api/quote/route.ts`, `app/api/contact/route.ts`) with server-side Turnstile verification.
6. **Trailing Slashes:** WordPress/PHP sitemap uses trailing slashes on core/service/location routes and no trailing slash on most blog post URLs (though blog `<link rel="canonical">` includes a trailing slash). Configure `trailingSlash` and canonical URLs consistently in Next.js.
