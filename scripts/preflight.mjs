/** Stops a build or deploy that would leak a secret or go out misconfigured. */
import { existsSync, readdirSync, readFileSync } from "node:fs";

const problems = [];
// The Cloudflare build copies .env files into the Worker bundle, so none may exist.
for (const f of readdirSync(".")) if (/^\.env(\.|$)/.test(f)) problems.push(`${f} would be copied into the deployed code. Move its values to .dev.vars and delete it.`);
if (process.argv[2] === "deploy") {
  const config = readFileSync("wrangler.jsonc", "utf8");
  if (config.includes("YOUR-SUBDOMAIN")) problems.push("Set APP_ORIGIN in wrangler.jsonc to your real address.");
  if (config.includes("00000000-0000")) problems.push("Set database_id in wrangler.jsonc. Run: npx wrangler d1 create chal-mithu");
  if (/(sk-ant-|AIza[\w-]{20}|eyJ[\w-]{20})/.test(config)) problems.push("wrangler.jsonc contains something that looks like a key. Use: npx wrangler secret put NAME");
  if (!existsSync("public/brand/tmdb.svg")) problems.push("The TMDB logo is missing from public/brand/tmdb.svg.");
}
if (problems.length) {
  console.error(`Stopped:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
