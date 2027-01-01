# Architecture

```
Browser ── page request ──▶ worker.ts (host, limits, nonce CSP, headers) ──▶ Server Components
   │
   ├─ POST /api/recommendations ─▶ api() ─▶ Zod ─▶ recommend()
   │                               origin           1. compose()   score the catalogue, pick 3
   │                               rate limit       2. venues      Google, else Geoapify (Swiggy first for food)
   │                               session          3. compose()   again, if every venue of a kind is closed
   │                               body cap         4. travel      Google Routes, else an estimate
   │                                                5. explain     LLM, else a template
   │                                                6. Zod         output check, including every link
   ├─ POST /api/plans ─▶ save a plan the server already holds, by id
   └─ Server actions ─▶ delete a plan, clear my data

Outbound calls: ProviderGuard (breaker, concurrency, 5 s) ─▶ safeFetch (host list, no redirects, size cap)
Storage: Cloudflare D1 (short cache, pending and saved plans)   Cloudflare rate limiting
```

## Main decisions

**Ratings are ranked fairly.** `src/lib/engine/rank.ts` pulls each rating towards the average until enough people have voted, so one 5-star review can't beat 4.6 from two thousand. One of the five cards is kept for a newcomer (fewer than 20 place reviews or 40 film ratings), ordered by the source's own relevance or popularity.

**Age checks fail closed.** The youngest person's age is always asked. For anyone under 18, a title with no known certificate is dropped, and when India and the US disagree the stricter certificate wins. Family viewing is held to 13+ unless someone turns that off. `stay-in.ts` repeats the check on the final list, whatever its source. See `tests/unit/watch.test.ts`.

**The PDF is made in the browser**, so a plan is never uploaded to export it. `src/lib/pdf/content.ts` decides what may be printed: Google and Swiggy place names are replaced by the kind of place and a link, because Google forbids exporting its content.

**Latest and Older films split at 1 January two years ago** (`latestFrom`). Latest needs 6.5 or more and enough votes, newest first. Older is best rated first.

**Posters come through `/api/poster`.** The CSP stays closed to other hosts and TMDB does not see visitors' addresses. The route accepts only a file name in TMDB's format.

**The catalogue holds kinds of outing, not businesses.** `src/lib/catalog/kinds.ts` has 24 activities and 11 food types with typical costs, hours and fit. This is why the app works with no keys, and why it cannot invent a venue. Venue names come only from a provider.

**Scoring is deterministic.** `src/lib/engine/score.ts` is a pure function over eight weighted criteria. The interface shows the result. Shuffling adds a small repeatable nudge and excludes activities already shown.

**Cities can opt out of kinds.** `notHere` in `cities.ts` stops suggestions that don't suit a place. Ahmedabad leaves out bars and clubs because Gujarat restricts alcohol.

**No free text.** Every input is an enum or bounded integer, including the neighbourhood. That removes most injection risk at the source.

**The model sees no venue names.** It gets enums and catalogue text, and writes `[ACTIVITY]` and `[FOOD]` slots that the server fills after checking the text. Digits, URLs, unknown capitalised names and availability claims are rejected. Any failure falls back to a template.

**Saving works by reference.** The browser sends a plan id, never plan content. The server keeps recent plans for 30 minutes per session.

**Google content is never stored or cached.** Google's terms forbid it, apart from place ids. This overrides the general "cache discovery data" goal. See `storable()` and the `cacheable` flag on each provider.

## Data contracts

| Contract | File |
| --- | --- |
| Recommendation request | `src/lib/contracts/plan-request.ts` |
| Recommendation response, links, errors | `src/lib/contracts/plan-response.ts` |
| Provider interface and results | `src/lib/contracts/provider.ts` |
| Save, delete and clear | `src/lib/contracts/saved.ts` |
| Environment | `src/lib/env.ts` |
| Model output | `src/lib/llm/explain.ts` |

## Where the build differs from the brief

- `ActivityProvider.search` and `getDetails` also take an `AbortSignal`, so a timeout really cancels the request.
- The bottom sheet uses the native `<dialog>` element. The usual shadcn/ui sheet injects styles that the strict CSP blocks. Other components follow shadcn/ui conventions, and `components.json` is included.
- **Cloudflare instead of Vercel, Redis, PostgreSQL and Prisma.** One D1 database replaces both stores. That removes two services, their passwords and about a hundred packages. SQL is prepared statements with bound values only.
- **Next.js 16 instead of 15**, because support for 15 ends on 31 January 2027.
- **No Next.js middleware.** `worker.ts` does that job outside the framework.
- Circuit breakers are per Worker instance. Cloudflare's rate limits are per location and approximate.
- There is no analytics vendor. The app keeps daily totals with nothing about the visitor.

## Cities

Nine cities have hand-picked areas. About 2,000 more come from GeoNames and start from the city centre. A further 10,800 areas in 1,400 cities come from Who's On First, checked against the post office directory (`scripts/build-areas.mjs`). The browser fetches one city's areas from `/api/areas/[city]` when it is picked; the server checks ids against the full list. Search runs in the browser. The server accepts only ids from the same list. "Use my location" rounds to about 1 km in the browser, and the server rounds again.

Partner pages exist only for some cities. `cities.ts` lists the ones that were checked. Everywhere else the link goes to the partner's front page, never to a guessed address.
