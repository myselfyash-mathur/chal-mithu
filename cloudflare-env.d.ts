import type * as CF from "@cloudflare/workers-types";

/** Only the names we use. Loading the whole package globally would replace the browser's own types. */
declare global {
  type D1Database = CF.D1Database;
  type RateLimit = CF.RateLimit;
  interface CloudflareEnv {
    DB: CF.D1Database;
    ASSETS: CF.Fetcher;
    APP_ORIGIN: string;
    RL_PAGE: CF.RateLimit;
    RL_POSTER: CF.RateLimit;
    RL_RECOMMEND_IP: CF.RateLimit;
    RL_RECOMMEND_SESSION: CF.RateLimit;
    RL_WRITE_IP: CF.RateLimit;
    RL_WRITE_SESSION: CF.RateLimit;
  }
}
