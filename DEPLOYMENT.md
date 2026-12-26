# Deploying DAYFLOW for $0/month (Free-for-Dev Stack)

A production-ready deployment blueprint using generous free-tier services curated from [`free-for-dev`](https://github.com/ripienaar/free-for-dev) and zero-key public APIs from [`public-apis`](https://github.com/public-apis/public-apis).

## Recommended $0/month Stack

| Layer | Service | Free Tier Highlight |
|---|---|---|
| **Hosting & Edge** | [Vercel Hobby](https://vercel.com) | Zero-config Next.js 16 deployment, preview PRs, global CDN, automatic HTTPS |
| **Database & Auth** | [Supabase Free](https://supabase.com) | Managed PostgreSQL, Auth (email/password + OAuth), Row Level Security, Storage |
| **DNS & Security** | [Cloudflare](https://www.cloudflare.com) | Free DNS, SSL, basic DDoS & bot protection |
| **Transactional Email** | [Resend](https://resend.com) | Free tier for password resets and reminder emails (connect as Supabase custom SMTP) |
| **Error Monitoring** | [Sentry](https://sentry.io) | Free developer plan for frontend & API error traces |
| **Rate Limiting** | [Upstash Redis](https://upstash.com) | Serverless Redis free tier for API rate limiting (search/auth/upload) |
| **CI / Automated QA** | [GitHub Actions](https://github.com/features/actions) | Run `npm test`, `npm run lint`, `npm run build` on every push |
| **Daily Quote API** | [DummyJSON Quotes](https://dummyjson.com/quotes/random) | No API key required, cached daily via `/api/daily-quote` with local fallback |

## Quick Launch Steps

1. **Create Supabase project** and run [`supabase/migrations/0001_phase1_foundation.sql`](supabase/migrations/0001_phase1_foundation.sql) in the SQL Editor.
2. **Copy environment variables** into Vercel (or local `.env.local`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app
   ```
3. **Configure Auth Redirect URLs** in Supabase → Authentication → URL Configuration:
   - Add `https://your-domain.vercel.app/auth/callback`
   - Add `http://localhost:3000/auth/callback` for local development
4. **Deploy to Vercel** by connecting your GitHub repository — Vercel automatically detects Next.js 16 and runs `next build`.
5. **(Optional) Add Sentry & Upstash** once traffic grows beyond personal use.

## Quality Checklist Before Going Public

- [ ] Verify RLS policies with two separate test accounts (User A cannot read User B's rows)
- [ ] Run `npm test && npm run lint && npm run build`
- [ ] Never commit `.env.local` or expose any `SUPABASE_SERVICE_ROLE_KEY` to `NEXT_PUBLIC_*`
- [ ] Enable Supabase email confirmation before allowing open public signups
