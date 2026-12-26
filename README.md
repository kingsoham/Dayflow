# DAYFLOW

**Plan. Organize. Achieve.** · Live domain: [https://dayflow.cc.cd](https://dayflow.cc.cd)

DAYFLOW is a personal productivity workspace for managing tasks, projects, studies, notes, calendar events, goals, and habits in one interface. Built for adults (**18+**) with neutral light and true charcoal dark themes, local-first responsiveness, and optional cloud sync via **Neon PostgreSQL** and **Better Auth**.

Operated by **OMG India** · [About](/about) · [Contact](/contact) · [Privacy Policy](/privacy) · [Terms & Conditions](/terms)

---

## Features

- **Dashboard (`/dashboard`)** — Greeting, 4-metric KPI row, Today's Tasks, Active Projects, Upcoming deadlines/events, and compact Weekly Overview chart.
- **Inbox (`/inbox`)** — Frictionless capture bar with expandable notes, status tabs (`Open`, `Processed`, `Archived`, `All`), inline triage metadata, and one-click conversion into Tasks, Notes, Projects, or Study topics.
- **My Tasks (`/tasks`)** — List and drag-and-drop Kanban Board views (`@dnd-kit`), sorting (`Newest`, `Due date`, `Priority`), status/priority filters, linked projects/folders, subtasks, and slide-over detail drawer.
- **Calendar (`/calendar`)** — Two-column calendar with mini month picker, `Month` / `Week` / `Day` / `Agenda` views, layer toggles, minimalist SVG category banners, and live public holiday feeds (Google Calendar public `.ics` feed with zero API key required, Google Calendar API v3 when configured, or Nager.Date fallback).
- **Projects (`/projects`, `/projects/[projectId]`)** — Dedicated project workspace with 7 tabs (`Overview`, `Features`, `Tasks`, `Bugs & Issues`, `Future Improvements`, `Project Notes`, `Activity`), milestones, and automatic or manual progress tracking.
- **Studies (`/studies`)** — Subject → Chapter → Topic hierarchy, Focus Timer with session logging, revision queue, exam dates, and topic detail drawer (notes, questions, validated reference links).
- **Notes (`/notes`, `/notes/[noteId]`)** — Distraction-free autosaving notebook with checklists, pinning, archiving, folder assignment, and subtle color accents.
- **Folders (`/workspace`)** — Unlimited nested folders with cycle protection, marker colors, Lucide icons, and grouped links to Projects, Tasks, and Notes.
- **Analytics (`/analytics`)** — Live `7d` / `30d` / `90d` metrics computed strictly from saved records (tasks completed, overdue count, study time, habit consistency, task status breakdown, project/subject progress).
- **Goals & Habits (`/goals`)** — Daily & weekly goals with radial SVG progress rings, one-tap Today check-ins, 7-day toggle bar, streak tracking, and a 52-week consistency heatmap.
- **Settings (`/settings`) & Profile (`/profile`)** — Workspace defaults, week start / time format / default task priority & view, reminder preferences, live **500 MB** per-user storage usage meter, avatar upload with magic-byte checks, and Trash recovery (`/trash`).

---

## Tech Stack

- **Framework:** Next.js `16` (App Router, Turbopack), React `19`, TypeScript `5`
- **Styling & UI:** Tailwind CSS v4, Satoshi (Fontshare), Lucide React, `next-themes`, Sonner
- **State, Forms & Charts:** TanStack Query v5, React Hook Form, Zod v4, Recharts, `@dnd-kit`
- **Database & Auth:** Neon Serverless PostgreSQL (`@neondatabase/serverless`), Drizzle ORM, Better Auth
- **Testing:** Vitest

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require
BETTER_AUTH_SECRET=<random-32-byte-secret>
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: Google Calendar API v3 (public holidays work via Google's public ICS feed without a key)
GOOGLE_CALENDAR_API_KEY=
GOOGLE_CALENDAR_ID=
```

Generate `BETTER_AUTH_SECRET` locally with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

### 3. Push the database schema to Neon

```bash
npx drizzle-kit push
```

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Scripts

```bash
npm run dev      # Start local dev server
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint
npm test         # Run Vitest unit tests
```

---

## Security & Data Limits

- **Strict per-user isolation:** Every authenticated API query scopes records to `session.user.id`.
- **500 MB per-user quota:** Hard cap enforced on `PUT /api/workspace` and `PUT /api/profile` (`HTTP 413` on overflow), measured with PostgreSQL `pg_column_size` via `GET /api/storage-usage`.
- **Authentication & headers:** Better Auth with salted password hashing, `HttpOnly`/`SameSite=Lax`/`Secure` (prod) cookies, rate limiting, `HSTS`, `CSP-Report-Only`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`.
- **Input & upload validation:** Strict Zod schemas on API payloads, `safeExternalUrl()` for external links, and magic-byte validation on PNG/JPEG/WebP avatar uploads (max `2 MB`).
- **Eligibility:** **18+ only** — enforced via unticked consent checkbox on `/signup` (`ageConfirmed`, `consentAt`).

*(Note: Keep `.env.local` uncommitted. Rotate database credentials in the Neon Console if ever shared. Enable 2FA on GitHub, Neon, and Vercel before public launch.)*

---

## Project Structure

```text
src/
├── app/                 # App Router pages, auth routes, legal pages & API routes
│   ├── (app)/           # Authenticated workspace routes
│   ├── (auth)/          # /login, /signup, /forgot-password
│   └── api/             # auth, workspace, profile, storage-usage, calendar feeds
├── components/          # Shell layout, UI primitives, shared components, CloudSyncProvider
├── db/                  # Drizzle schema & Neon serverless client
├── features/            # Modular feature views (dashboard, tasks, calendar, goals, etc.)
├── lib/                 # Auth, storage, quota, security, validation, tests
├── proxy.ts             # Next.js 16 route protection proxy
└── types/               # Shared TypeScript definitions
```

---

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for deployment guidance. When deploying on **Vercel**:

1. Import the GitHub repository in Vercel.
2. Add `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=https://dayflow.cc.cd`, and `NEXT_PUBLIC_APP_URL=https://dayflow.cc.cd` in **Project Settings → Environment Variables**.
3. Attach `dayflow.cc.cd` in **Settings → Domains** (HTTPS enabled automatically) and redeploy.

---

## Contact

**OMG India**
Bank Colony, Ahmedpur, Dist. Latur, 413515, India
Email: `soham@omgindia.com` · Phone: `9623202892`
Grievance Officer: **Soham Khandade** (`sadashivkhandade1011@gmail.com`)
