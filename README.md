# Chal Mitthu

*The last-minute party planner.* "Chal Mitthu" is Hindi for "come on, Mitthu", the name everyone gives a pet parakeet.

Helps a small group decide what to do right now. Say who's coming, where you are and what you can spend, and get an activity, somewhere to eat and a backup, each with a link to the partner's site.

Or stay in: tell it who's home and how old the youngest person is, and get rated movies and series that suit them, things to do and something to eat.

Change the city, area or activity at any time, pick the places you like, and download the plan as a PDF.

It suggests plans. It does not book, order or take payment, and there is no login.

## Run it

You need Node.js 22 or later.

```bash
npm ci
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

Open http://localhost:3000. It works with no keys. Add any you have to `.dev.vars` and restart. Don't use `.env` files: the Cloudflare build copies them into the deployed code, so the build stops if it finds one.

## Deploy

Follow [docs/DEPLOY.md](docs/DEPLOY.md). It covers Cloudflare, step by step, and how the keys stay hidden.

## Commands

| Command | Does |
| --- | --- |
| `npm run check` | Lint, types and unit tests |
| `npm run preview` | Builds the Worker and runs it on your computer, in Cloudflare's runtime |
| `npm run build:worker && npm run test:e2e` | Browser and security tests on the built Worker. Run `npx playwright install chromium` once. |
| `npm run deploy` | Checks everything, updates the database and deploys |
| `npm run links` | Prints partner links, to check by hand |

The planner browser tests skip themselves between 9 pm and 7 am India time, because few activities are open then.

## Keys

All optional except `SESSION_SECRET`.

| Key | Adds |
| --- | --- |
| `TMDB_READ_TOKEN` | Ratings, posters, age certificates, where to stream, films in cinemas |
| `GOOGLE_MAPS_API_KEY` | Top 5 real places per stop with ratings, review counts and opening status; live travel time |
| `GEOAPIFY_API_KEY` | Real places without ratings. No card needed. Used when Google isn't set or fails. |
| `ANTHROPIC_API_KEY` | Written explanations. A template is used otherwise. |
| `SWIGGY_PARTNER_APPROVED`, `SWIGGY_MCP_ACCESS_TOKEN` | Swiggy restaurants, [if Swiggy approves shared use](docs/PROVIDERS.md#swiggy-approval-alone-may-not-be-enough) |

## Structure

```
worker.ts          the front door: security headers, limits, daily clean-up
src/app            pages, API routes, server actions
src/components     interface (ui/ holds the shadcn-style parts)
src/lib/contracts  Zod schemas
src/lib/catalog    cities (about 2,000, from GeoNames), their areas (about 10,800), kinds of outing, ideas for home (the seed data)
src/lib/engine     scoring and plan building, pure functions
src/lib/providers  one adapter per external source
src/lib/http       safe outbound requests, breaker, timeouts
src/lib/security   CSP, links, sessions, rate limits, sanitising
src/lib/llm        explanation prompt and output checks
src/lib/plans      orchestration and saved plans
src/lib/pdf        itinerary PDF, made in the browser
migrations         database tables (Cloudflare D1)
tests              unit (Vitest) and browser (Playwright)
```

To change costs, hours or what suits whom, edit `src/lib/catalog/kinds.ts`. To change what the planner values, edit `WEIGHTS` in `src/lib/engine/score.ts`.

## More

- [Deploying to Cloudflare](docs/DEPLOY.md)
- [Architecture and data contracts](docs/ARCHITECTURE.md)
- [Provider guide](docs/PROVIDERS.md)
- [Security checklist](docs/SECURITY.md)
