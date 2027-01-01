# Deploying to Cloudflare

Takes about 15 minutes. You need a free Cloudflare account and Node.js 22.

**On Windows,** use WSL for these steps, or deploy from GitHub (last section). The Cloudflare build tool for Next.js, OpenNext, is made for Linux and macOS and can fail in PowerShell. `npm run dev` is fine on Windows.

## 1. Install and sign in

```bash
npm ci
npx wrangler login
```

## 2. Create the database

```bash
npx wrangler d1 create chal-mithu
```

Copy the `database_id` it prints into `wrangler.jsonc`, replacing the zeros. If Wrangler offers to edit the file for you, say no, so you don't get two entries.

## 3. Set your address

In `wrangler.jsonc`, change `APP_ORIGIN`. Your free address is `https://chal-mitthu.<your-subdomain>.workers.dev`. Find the subdomain in the Cloudflare dashboard under Workers and Pages. No slash at the end.

The app answers only to this exact address, so a typo here means every page says "Wrong host".

## 4. Add your secrets

Each command asks for the value and hides what you paste. If it offers to create the Worker, say yes.

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"   # copy the output for the next line
npx wrangler secret put SESSION_SECRET
npx wrangler secret put TMDB_READ_TOKEN
npx wrangler secret put GOOGLE_MAPS_API_KEY   # optional
npx wrangler secret put GEOAPIFY_API_KEY      # optional
```

## 5. Deploy

```bash
npm run deploy
```

This runs the tests and a vulnerability check, creates the tables, then deploys. It stops if anything fails.

## 6. Check it

1. Open your address, make a plan and save it.
2. Open "Stay in" and check that films show ratings. If not, run `npx wrangler tail` and look for `provider.failure`.
3. In the browser, open developer tools, Network, and search all responses for the first few characters of a key. You should find nothing.

## How the keys stay hidden

- `wrangler secret put` encrypts the value in Cloudflare. It can't be read back, in the dashboard or by command.
- Only server code reads keys. The browser talks to your own `/api` addresses and never to TMDB, Google or Geoapify.
- A test scans the browser files for key names and key patterns on every run.
- `.dev.vars` is for your computer. Git ignores it and it isn't deployed.
- The build stops if a `.env` file exists, because the Cloudflare build would copy it into the Worker.
- Logs drop any field that looks like a key, and never include request addresses for partners.

If a key ever leaks, for example in a commit or a screenshot, make a new one at the provider, run `wrangler secret put` again and delete the old one. Removing the commit is not enough.

## Settings to change in Cloudflare

- **Custom domain:** add `"routes": [{ "pattern": "example.com", "custom_domain": true }]` to `wrangler.jsonc`, set `"workers_dev": false`, update `APP_ORIGIN` and deploy. Then turn on **Always Use HTTPS**.
- **Leave off** Rocket Loader, Email Address Obfuscation and automatic Web Analytics. They add scripts that the security policy blocks.
- **Billing alerts:** set one for Google Maps, with a daily quota on each API.

## Free plan limits

- 100,000 requests a day, then visitors see an error until the next day.
- **10 ms of processing time for each request.** Rendering a page can go over that, which shows as "Error 1102". If you see it in `wrangler tail`, the Workers Paid plan raises the limit.
- D1 has daily read and write limits too. The app writes once or twice per plan.

## Deploying from GitHub

Connect the repository under Workers and Pages, Settings, Builds. Build command: `npm run build:worker`. Deploy command: `npx opennextjs-cloudflare deploy`. Run `npm run db:remote` yourself when a file is added to `migrations/`.
