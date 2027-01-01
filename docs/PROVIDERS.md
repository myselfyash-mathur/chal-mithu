# Provider guide

Checked on 31 December 2026 and 1 January 2027. Partner sites change, so run `npm run links` before each release and click through the list.

| Provider | Live data | Links | Without credentials |
| --- | --- | --- | --- |
| BookMyShow | No public API. Only through a contracted partner feed. | City pages for movies, events and plays | Links only |
| District | No public API | City activity pages | Links only |
| Swiggy Dineout | Builders Club, by approval. See the login problem below. | City Dineout page | Links only |
| Google Places and Routes | Venues, ratings, review counts, price level, open now, current driving time | Maps links, no key needed | Maps search links |
| TMDB | Ratings, posters, certificates, Indian streaming services, films in cinemas | JustWatch search | A built-in list, with no ratings shown |
| Geoapify | Real places from OpenStreetMap data. No ratings or opening status. | Maps links | Skipped |
| Blinkit and Instamart | None used | Snack searches | Always work |

## Swiggy: approval alone may not be enough

Swiggy's [authentication guide](https://mcp.swiggy.com/builders/docs/start/authenticate/) describes a login for each user, with a phone number and one-time code. Tokens belong to that user, and no shared server credential is documented. This app promises no login and no phone numbers, so the documented flow does not fit it.

The adapter therefore stays on links unless **both** are set:

- `SWIGGY_PARTNER_APPROVED=true`, which you should set only with Swiggy's written approval for shared server-side use
- `SWIGGY_MCP_ACCESS_TOKEN`, issued for that purpose. Do not use a personal token.

Documented access tokens last 5 days. This app does not refresh them; agree on renewal with Swiggy. Ask about caching and display terms too. Until you know them, the app stores nothing from Swiggy. The live path is tested against sample responses built from the public documentation, not against Swiggy's server.

## TMDB (movies and series)

1. Create an account at themoviedb.org and request an API key under Settings, API.
2. Copy the **API Read Access Token**, not the shorter API key, into `TMDB_READ_TOKEN`.

Rules that apply to you:

- **Free for non-commercial use only.** TMDB treats a project as commercial if its main purpose is to earn revenue for its owner. Get a licence from TMDB before you monetise this app.
- **Attribution.** The required notice is on the results and the Privacy page. TMDB's logo is in `public/brand/tmdb.svg`, unaltered and smaller than ours, as its rules require. It came from an open-source project's copy, because TMDB's site could not be reached from the build environment. Compare it with the one at themoviedb.org/about/logos-attribution.
- **JustWatch** must be credited for streaming information. It is.
- **No machine learning use**, and no caching past six months. The app keeps film data out of the explanation model, caches it for a day and drops it from saved plans.

Some Indian networks have blocked TMDB. The app calls it from your server, so visitors are unaffected, but local development may need a different network.

The built-in list in `src/lib/catalog/home.ts` is a stopgap: it has no ratings and will date. The five 2026 entries were checked against published age ratings in December 2026. The rest were not, so confirm them before launch.

## Events: why there are no event ratings

BookMyShow and District show interest counts on their own pages, but neither offers a public API, and copying those pages would break this project's no-scraping rule. For comedy, gigs and plays the app shows rated **venues** and links out for the listings. A signed partner feed is the way to show the events themselves.

## BookMyShow

Do not scrape it or call its private endpoints. If you sign a partner agreement, implement `PartnerFeed` and pass it to `BookMyShowProvider`. The planner does not query that feed yet: add the provider to `activityVenues` in `registry.ts`.

**The BookMyShow links have not been checked.** The site could not be opened from the build environment. They follow its long-standing address pattern. Click through them before launch.

## District

City pages come from District's own links. Delhi now uses "new-delhi", which fixes the earlier missing page. Cities without a listed page go to District's events page.

## Google Maps Platform

1. Enable **Places API (New)** and **Routes API**.
2. Create one key per environment. Restrict it to those two APIs. Cloudflare Workers have no fixed IP address, so an IP restriction would break it. Quotas are your safety net.
3. Set quotas and a budget alert. Ratings are in the Text Search Enterprise tier, which "open now" already used, so the cards add no new tier. One plan can make up to six Places searches (more if closed places are swapped out) and three Routes calls.
4. Set `GOOGLE_MAPS_API_KEY`.

Google's [policies](https://developers.google.com/maps/documentation/places/web-service/policies) forbid caching or storing content except place ids, and require attribution. The app does both. They also expect public terms of use and a privacy policy, so have yours reviewed.

## Geoapify

Free for 3,000 credits a day, no card, and public apps are allowed. It requires attribution to Geoapify and OpenStreetMap, which the app shows. It replaced the earlier OpenStreetMap option because the free public OpenStreetMap servers ask apps with many users not to rely on them.

1. Create a project at geoapify.com and copy its key.
2. Set `GEOAPIFY_API_KEY`.

## Blinkit, Instamart and Swiggy

**Linking is fine; logos are not.** Both companies' terms claim their names and logos as trademarks and give no licence to use them. Linking to someone's site does not grant one. So the app names them in plain text to say where a link goes, shows no logos, and says on the Credits section that they don't endorse it. If you want logos, write to each company and keep their written permission.

The app opens a search page and reads nothing back: no prices, stock or delivery times. Showing those would mean scraping. The search addresses match what other sites publish but could not be opened from the build environment, so click each once before launch.

## Adding a provider

1. Implement `ActivityProvider` in `src/lib/providers/`. Return only what `ActivityResultSchema` allows.
2. Add its host to `OUTBOUND_HOSTS` in `safe-fetch.ts`.
3. Set `cacheable` according to its terms.
4. Register it, and add its link pattern to `src/lib/security/links.ts`.
5. Set `openNow` only from an approved live source.
