# ⚡ DAYFLOW

**Plan. Organize. Achieve.** — Your entire life, in one calm flow.

🌐 **Live:** [https://dayflow.cc.cd](https://dayflow.cc.cd) · 📦 **Repo:** [github.com/kingsoham/Dayflow](https://github.com/kingsoham/Dayflow)

DAYFLOW is a full-stack personal productivity workspace built for adults (**18+**) to manage tasks, projects, studies, notes, calendar events, goals, and habits in one place. Designed with neutral light and true charcoal dark themes, fast local caching, and isolated cloud sync via **Neon PostgreSQL** and **Better Auth**.

Operated by **OMG India** · [About](https://dayflow.cc.cd/about) · [Contact](https://dayflow.cc.cd/contact) · [Privacy Policy](https://dayflow.cc.cd/privacy) · [Terms & Conditions](https://dayflow.cc.cd/terms)

---

## ✨ Features

- 📊 **Dashboard (`/dashboard`)** — Personalized greeting (timezone-aware), 4-metric KPI strip, Today's Tasks with daily goal target, Active Projects, Upcoming 14-day schedule, and compact Weekly Overview chart.
- 📥 **Inbox (`/inbox`)** — Fast capture bar with expandable notes, status tabs (`Open`, `Processed`, `Archived`, `All`), inline triage metadata, and one-click conversion into Tasks, Notes, Projects, or Study topics (duplicate-safe).
- ✅ **My Tasks (`/tasks`)** — List & drag-and-drop Kanban Board (`@dnd-kit` with keyboard support), sorting, status/priority filters, linked projects/folders, subtasks, and slide-over detail drawer.
- 📅 **Calendar (`/calendar`)** — `Month`, `Week`, `Day`, and `Agenda` views with `12h`/`24h` formatting, configurable week start (`Sun`/`Mon`), layer toggles, and live public holiday feeds (Google Calendar public `.ics`, optional API v3, Nager.Date fallback).
- 🚀 **Projects (`/projects`, `/projects/[id]`)** — 7-tab workspace (`Overview`, `Features`, `Tasks`, `Bugs & Issues`, `Future Improvements`, `Project Notes`, `Activity`), editable `Start date` & `Deadline` timeline, milestones, and stage-based + weighted auto-progress (with manual override).
- 📚 **Studies (`/studies`)** — Subject → Chapter → Topic hierarchy, wall-clock Focus Timer with session logging, revision queue, exam dates, and topic detail drawer (notes, questions, validated reference links).
- 📝 **Notes (`/notes`, `/notes/[id]`)** — Distraction-free autosaving notebook with flush-on-leave protection, conflict detection, checklists, pinning, archiving, color accents, and Task conversion (preserving checklist items as subtasks).
- 📁 **Folders (`/workspace`)** — Unlimited nested folders with cycle protection, marker colors, Lucide icons, cascading soft-delete/restore, and grouped views of linked items.
- 📈 **Analytics (`/analytics`)** — Live `7d` / `30d` / `90d` metrics computed strictly from saved records: completed tasks, overdue count, study time, habit consistency (since creation date), task status breakdown, and project/subject progress.
- 🎯 **Goals & Habits (`/goals`)** — Daily & weekly goals with automatic period rollover and radial SVG progress rings, one-tap check-ins, 7-day toggle bar, streak tracking, and a 52-week consistency heatmap.
- 🔎 **Command Palette (`Ctrl+K` / `⌘+K`)** — Keyboard-navigable search across tasks, projects, notes, topics, folders, inbox items, events, pages, and quick actions.
- 🗑️ **Trash (`/trash`)** — Full recovery & permanent purge for Tasks, Notes, Projects, Folders, Inbox items, Subjects, Chapters, Study Topics, and Calendar Events.
- ⚙️ **Settings (`/settings`) & Profile (`/profile`)** — Live wired preferences (timezone, week start, `12h`/`24h` clock, landing page, default task view/priority, reminder window, overdue indicator, toast control), avatar upload, JSON backup export, and live **500 MB** storage quota meter.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Next.js `16` (App Router, Turbopack), React `19`, TypeScript `5` |
| **UI & Styling** | Tailwind CSS v4, Satoshi (Fontshare), Lucide React, `next-themes`, Sonner |
| **State & Data** | TanStack Query v5, React Hook Form, Zod v4, Recharts, `@dnd-kit` |
| **Backend & Auth** | Neon Serverless PostgreSQL, Drizzle ORM, Better Auth |
| **Testing** | Vitest (`10` suites, `51` unit tests) |

---

## 🚀 Quick Start

```bash
git clone https://github.com/kingsoham/Dayflow.git
cd Dayflow
npm install
```

Copy `.env.example` to `.env.local` and fill in:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require
BETTER_AUTH_SECRET=<random-32-byte-secret>
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: Google Calendar API v3 (public holidays work via ICS without a key)
GOOGLE_CALENDAR_API_KEY=
GOOGLE_CALENDAR_ID=
```

Generate `BETTER_AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Push schema and start the dev server:

```bash
npx drizzle-kit push
npm run dev
```

---

## 📜 Scripts

```bash
npm run dev      # Start local dev server
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint
npm test         # Run Vitest unit tests
```

---

## 🔒 Security & Data Isolation

- **Per-user isolation:** Composite `(user_id, id)` primary keys on all 13 workspace tables, `session.user.id`-scoped queries, and browser cache clearing on sign-out / account switch.
- **Atomic & validated sync:** Serialized cloud writes via atomic Neon `db.batch()`, chunked bulk inserts, strict Zod entity schemas, and `Cache-Control: no-store` reads.
- **500 MB per-user quota:** Enforced server-side on `PUT /api/workspace` and `PUT /api/profile` (`HTTP 413`).
- **Auth & headers:** Better Auth salted password hashing, `HttpOnly`/`SameSite=Lax`/`Secure` cookies, server-enforced **18+ consent**, rate limiting, `HSTS`, `CSP-Report-Only`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
- **Safe uploads & URLs:** Magic-byte validation on PNG/JPEG/WebP avatars (`max 2 MB`) and `safeExternalUrl()` filtering on external links.

---

## 📂 Project Structure

```text
src/
├── app/                 # App Router pages, auth routes, SEO/legal pages & API routes
│   ├── (app)/           # Authenticated workspace pages
│   ├── (auth)/          # /login, /signup, /forgot-password
│   └── api/             # auth, workspace, profile, storage-usage, calendar feeds
├── components/          # AppShell, CommandPalette, QuickCapture, CloudSyncProvider, UI
├── db/                  # Drizzle schema & Neon serverless client
├── features/            # Modular views (dashboard, tasks, projects, studies, notes, etc.)
├── lib/                 # Auth, storage, quota, security, validation & tests
├── proxy.ts             # Route protection proxy
└── types/               # Shared TypeScript types
```

---

## ☁️ Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for full steps. On **Vercel**:

1. Import `kingsoham/Dayflow`.
2. Add `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=https://dayflow.cc.cd`, and `NEXT_PUBLIC_APP_URL=https://dayflow.cc.cd` in **Settings → Environment Variables**.
3. Attach `dayflow.cc.cd` in **Settings → Domains** and redeploy.

---

## 📬 Contact

**OMG India** · Bank Colony, Ahmedpur, Dist. Latur, 413515, India  
📧 `soham@omgindia.com` · 📞 `9623202892`  
Grievance Officer: **Soham Khandade** (`sadashivkhandade1011@gmail.com`)
