# Security checklist

**Done** means implemented in this repository and, where a test is named, tested. **You** means it depends on your hosting or process.

## OWASP Top 10 (2021)

| Risk | Status | How | Evidence |
| --- | --- | --- | --- |
| A01 Broken access control | Done | Saved plans are always queried by session hash. Origin allow-list on every API route. No wildcard CORS. | `security.spec.ts`: another session gets 404, other origins 403 |
| A02 Cryptographic failures | Done / You | 256-bit session ids, stored only as an HMAC. HSTS. D1 encrypts at rest. | `security.test.ts` |
| A03 Injection | Done | Strict Zod schemas, no free text, prepared statements only, React escaping, `react/no-danger` lint rule, nonce CSP | `validation.test.ts`, `security.spec.ts` |
| A04 Insecure design | Done | Clients cannot submit plan content. The model has no tools and sees no venue names. | `llm.test.ts` |
| A05 Misconfiguration | Done | The first request fails if production settings are missing or unsafe. Security headers on every page. | `validation.test.ts`, `security.spec.ts` |
| A06 Vulnerable components | Done / You | Lockfile, `npm audit` and dependency review in CI, Dependabot. **You:** merge updates promptly. | `ci.yml` |
| A07 Authentication failures | Not applicable | There are no accounts. The session cookie is `__Host-`, HttpOnly, Secure, SameSite=Lax. | `planner.spec.ts` |
| A08 Integrity failures | Done | Actions pinned to commits. Stored plans are re-validated when read. | `ci.yml`, `saved.ts` |
| A09 Logging and monitoring | Done / You | JSON logs with request ids, flat fields and redaction. **You:** alerts on the events below. | `logger.ts` |
| A10 SSRF | Done | Fixed host list, no user URLs, no redirects. The poster route takes a file name only. Workers sit outside any private network, and a compatibility flag forces public routing. | `security.test.ts` |

## OWASP ASVS 4.0.3, by chapter

| Chapter | Status | Notes |
| --- | --- | --- |
| V1 Architecture | Done | `ARCHITECTURE.md`. One entry point for API calls, one exit for outbound calls. |
| V2 Authentication | Not applicable | No accounts |
| V3 Session management | Done | Random ids, 30-day expiry, clearing deletes server data and the cookie |
| V4 Access control | Done | Session-scoped queries, origin checks |
| V5 Validation and encoding | Done | Unknown fields rejected; output validated as well as input |
| V6 Stored cryptography | Done / You | HMAC-SHA256 for ids. Encryption at rest is your host's. |
| V7 Errors and logging | Done | Generic messages. User, provider and server faults are logged separately. |
| V8 Data protection | Done | `no-store` on API responses, 30-minute pending plans, clear-data action |
| V9 Communications | Done / You | HTTPS-only outbound, HSTS. Turn on "Always Use HTTPS" for a custom domain. |
| V10 Malicious code | Done | CodeQL, pinned dependencies |
| V11 Business logic | Done | Rate limits by address and session, body size cap |
| V12 Files | Not applicable | No uploads |
| V13 API | Done | JSON only, method and content-type checks |
| V14 Configuration | Done | CSP with no unsafe source, headers tested on a production build |

This is a self-assessment, not an audit. Get an independent review before you rely on it.

## Before you launch

- [ ] Set secrets with `npx wrangler secret put`. Use different keys per environment.
- [ ] Turn on two-factor login for Cloudflare, GitHub, TMDB and Google.
- [ ] Rotate provider keys on a schedule. Rotating `SESSION_SECRET` orphans saved plans.
- [ ] Alert on `security.injection_attempt`, `store.unavailable`, `provider.failure` and server faults.
- [ ] Have the privacy page reviewed, including against India's DPDP Act.
- [ ] Submit your domain to the HSTS preload list only if every subdomain uses HTTPS. The header already says `includeSubDomains`.

## Known limits

- Cloudflare's rate limits are approximate and counted per location, so a widely spread attack gets more through. Cloudflare's own DDoS protection sits in front.
- Nobody can promise "no zero days". The aim is few dependencies, fast patching and layers that hold if one fails.
- Injection detection is a monitoring aid. The structural controls are the protection.
- CSP applies `'strict-dynamic'`, so a script Next.js trusts can load others.

## Patch state on 1 January 2027

- Next.js 16.5.3. The December 2026 release fixed eight advisories in 16.5.2. Version 15 stops getting fixes on 31 January 2027, so the app moved to 16.
- React 19.3.1. `npm audit` reports nothing. `overrides` in `package.json` pins patched versions of four indirect packages (ws, terser, postcss, glob). Remove each once its parent package catches up.
- There is no Next.js middleware or image optimiser, two areas with repeated advisories.

**When a new advisory appears:** `npm update`, then `npm run deploy`. The deploy stops if tests fail or a high-severity advisory is open. To undo a bad release: `npx wrangler rollback`.
