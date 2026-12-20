<p align="center">
  <img src="./public/soulnest-logo.svg" alt="SoulNest Logo" width="80" height="80" />
</p>

<h1 align="center">SoulNest</h1>

<p align="center">
  <strong>Where deep stories find a quiet home.</strong><br />
  A calm, human-centric blogging, digital garden, and topic-community platform built with Next.js App Router, Prisma, PostgreSQL, and Supabase.
</p>

---

## Features

- **Authentication (Supabase Email Auth)** — Email/password sign-up, login, email confirmation callback, and password recovery (`/login`, `/register`, `/forgot-password`, `/reset-password`) with server-side session verification via `@supabase/ssr` and Next.js 16 `src/proxy.ts`.
- **User Profiles** — Public writer profiles (`/u/[username]`) with display name, bio, avatar, interests, follower/following lists, published stories, and reposts, editable from `/settings`.
- **Rich Markdown Blog Editor** — Formatting toolbar (headings, bold, italic, quotes, lists, links, images, dividers, inline code, language-tagged copyable code blocks), Write / Split / Preview modes, hashtags, cover image preview, mood tags, and community assignment (`/write`).
- **Drafts, Autosave & Scheduling** — 3.5s debounced database autosave, local draft restore banner, `/write?id=...` edit mode, `scheduledFor` publishing, and lazy + cron-triggered promotion (`/api/cron/publish-scheduled`).
- **Personalized Feed** — Switch between **Recommended**, **Following**, and **Trending** feeds with mood filters on `/`.
- **Social Interactions** — Soulful reactions (`Touched my soul`, `Made me think`, `Rainy day bookmark`), threaded comments and replies (with author delete & moderation), shares, and reposts.
- **Search & Explore** — Debounced search across stories, writers, hashtags, and topic communities on `/explore`.
- **Soulbook & Bookmark Collections** — Personal sanctuary (`/soulbook`) for saved stories, custom bookmark collections, highlighted passages, and draft/scheduled/published story management.
- **Real-Time Notifications** — Navbar activity bell and `/notifications` page backed by PostgreSQL and Supabase Realtime subscriptions (`postgres_changes`).
- **Topic Communities (Nests)** — Create communities, join/leave, browse community stories, and participate in topic discussion threads (`/nests`, `/nests/[slug]`).
- **Analytics Dashboard** — Views, reactions, reflections, reposts, follower growth (30-day & 14-day bar charts), engagement rate, and per-story performance (`/analytics`).
- **Safety & Moderation** — Report users, stories, or comments; block and mute accounts with server-side filtering across feeds, search, comments, and discussions (`/settings`).
- **Reading Atmosphere** — 3 themes (**Light**, **Sepia**, **Dark**) and zero-asset procedural Web Audio API ambient soundscapes (**Gentle Rain**, **Warm Hearth**, **Zen Forest**).

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js App Router, React 19, TypeScript (strict) |
| Styling | Tailwind CSS v4, CSS variable design tokens, `Lora` + `Plus Jakarta Sans` |
| Icons | `lucide-react` |
| Markdown | `react-markdown`, `remark-gfm` |
| Auth & Realtime | Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`), Supabase Realtime |
| Database & ORM | PostgreSQL (Supabase), Prisma Client v7 (`@prisma/client`, `@prisma/adapter-pg`) |
| Validation | Zod v4 |

---

## Official Brand Mark

The SoulNest botanical leaf logo is defined as:

- [`public/soulnest-logo.svg`](./public/soulnest-logo.svg) — Static brand asset referenced in `metadata.icons` and docs
- [`src/app/icon.svg`](./src/app/icon.svg) — App Router favicon used in browser tabs and bookmarks
- [`src/components/brand/SoulNestLogo.tsx`](./src/components/brand/SoulNestLogo.tsx) — Reusable React component used in the Navbar, Soulbook (bookmarks view), and authentication pages

Palette: Sage Green `#4A6B5D`, Warm Cream `#FAF8F5`, and Terracotta `#C86D51`.

---

## Project Structure

```text
soulnest/
├── prisma/
│   └── schema.prisma            # PostgreSQL schema (17 models/join tables)
├── public/
│   └── soulnest-logo.svg        # Official SoulNest leaf logo
├── src/
│   ├── actions/                 # Server Actions (auth-verified server-side)
│   │   ├── analytics.ts
│   │   ├── auth.ts
│   │   ├── collections.ts
│   │   ├── comments.ts
│   │   ├── feed.ts
│   │   ├── highlights.ts
│   │   ├── moderation.ts
│   │   ├── nests.ts
│   │   ├── notifications.ts
│   │   ├── posts.ts
│   │   ├── profiles.ts
│   │   ├── reactions.ts
│   │   └── search.ts
│   ├── app/
│   │   ├── (auth)/              # login, register, forgot-password, reset-password
│   │   ├── api/cron/            # scheduled post publisher endpoint
│   │   ├── auth/callback/       # Supabase email/recovery callback handler
│   │   ├── analytics/
│   │   ├── explore/
│   │   ├── nests/[slug]/
│   │   ├── notifications/
│   │   ├── settings/
│   │   ├── soulbook/
│   │   ├── story/[slug]/
│   │   ├── u/[username]/
│   │   ├── write/
│   │   ├── globals.css
│   │   ├── icon.svg             # Official leaf favicon/bookmark icon
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── brand/               # SoulNestLogo
│   │   ├── explore/
│   │   ├── home/
│   │   ├── layout/              # Navbar, AmbientPlayer, ThemeSwitcher, NotificationBell
│   │   ├── moderation/          # ModerationMenu
│   │   ├── nests/
│   │   ├── profile/
│   │   ├── story/               # MarkdownRenderer, ReactionsBar, CommentsSection, etc.
│   │   └── write/               # StoryEditor
│   ├── context/                 # AuthContext, ThemeContext, AudioContext
│   ├── data/                    # Demo fallback stories
│   ├── lib/
│   │   ├── supabase/            # env, browser client, server client, profile sync
│   │   ├── utils/               # content helpers, safe redirect helper
│   │   ├── constants.ts
│   │   ├── db.ts
│   │   ├── moderation.ts
│   │   ├── notifications.ts
│   │   ├── scheduled.ts
│   │   └── validation.ts
│   └── proxy.ts                 # Next.js 16 session refresh proxy
├── next.config.ts
├── prisma.config.ts
└── package.json
```

---

## Getting Started

### 1. Install Dependencies

```bash
npm install --legacy-peer-deps
```

### 2. Configure Environment Variables

Create a `.env` file in the project root with your Supabase PostgreSQL and Auth credentials:

```env
# Pooled connection for app runtime (Supabase Transaction Pooler, port 6543)
DATABASE_URL="postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?pgbouncer=true"

# Session pooler / direct connection for Prisma schema commands (port 5432)
DIRECT_URL="postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres"

# Supabase Auth & Realtime
NEXT_PUBLIC_SUPABASE_URL="https://<PROJECT_REF>.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."

# Optional: protects /api/cron/publish-scheduled
# CRON_SECRET="your-random-secret"
```

> **Tip:** If your network is IPv4-only and `db.<PROJECT_REF>.supabase.co` fails with `ENOTFOUND`, use the **Session Pooler** connection string (port `5432`) for `DIRECT_URL`. URL-encode special characters in your database password (e.g. `@` → `%40`, `%` → `%25`).

### 3. Generate Prisma Client & Sync Database

```bash
npx prisma generate
npx prisma db push
```

### 4. Configure Supabase Dashboard

1. **Authentication → Providers:** Enable **Email**.
2. **Authentication → URL Configuration → Redirect URLs:** Add:
   - `http://localhost:3000/auth/callback`
   - `https://<your-production-domain>/auth/callback`
3. **Database → Publications → `supabase_realtime`** *(optional, for live push notifications):* Enable replication on the `notifications` table.

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npx prisma generate` | Regenerate Prisma Client |
| `npx prisma db push` | Push `prisma/schema.prisma` to PostgreSQL |
| `npx prisma validate` | Validate `prisma/schema.prisma` |

---

## Security Notes

- Every mutating and private-read Server Action derives the caller's identity strictly from the verified Supabase session cookie (`supabase.auth.getUser()`) — client-supplied user IDs are never trusted.
- Markdown content is rendered safely with `react-markdown` and `remark-gfm` (raw HTML disabled, `http(s):`-only URL checks on links and images).
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) are configured in `next.config.ts`.
- Never commit `.env` files or database credentials.

---

## License

Private project.
