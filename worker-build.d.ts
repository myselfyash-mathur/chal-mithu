/** Written by the build. */
declare module "*/.open-next/worker.js" {
  const app: { fetch(req: Request, env: CloudflareEnv, ctx: unknown): Promise<Response> };
  export default app;
}
