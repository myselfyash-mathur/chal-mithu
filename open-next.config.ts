import { defineCloudflareConfig } from "@opennextjs/cloudflare";
// Every page is rendered per request, so no page cache is configured.
export default defineCloudflareConfig();
