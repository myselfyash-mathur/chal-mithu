import "server-only";
import { errorMessage, logger } from "@/lib/logger";
import { UpstreamError } from "./safe-fetch";

/** Opens after repeated failures, then lets one probe through after a cool-down. */
export class CircuitBreaker {
  private failures = 0;
  private openedAt: number | null = null;
  private probing = false;
  constructor(private opts = { threshold: 4, coolDownMs: 30_000 }, private now: () => number = Date.now) {}
  get state(): "closed" | "open" | "half_open" {
    if (this.openedAt === null) return "closed";
    return this.now() - this.openedAt >= this.opts.coolDownMs ? "half_open" : "open";
  }
  tryEnter(): boolean {
    if (this.state === "closed") return true;
    if (this.state === "open" || this.probing) return false;
    return (this.probing = true);
  }
  success() {
    this.failures = 0;
    this.openedAt = null;
    this.probing = false;
  }
  failure() {
    this.probing = false;
    if (++this.failures >= this.opts.threshold) this.openedAt = this.now();
  }
}

/** Caps outbound calls for one request: Workers cannot hand a promise from one request to another. Waiting callers still obey their timeout. */
export class Semaphore {
  private active = 0;
  private queue: Array<() => void> = [];
  constructor(private max: number) {}
  async run<T>(signal: AbortSignal, fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.max)
      await new Promise<void>((resolve, reject) => {
        const go = () => (signal.removeEventListener("abort", drop), resolve());
        const drop = () => ((this.queue = this.queue.filter((q) => q !== go)), reject(new UpstreamError("timeout")));
        this.queue.push(go);
        signal.addEventListener("abort", drop, { once: true });
      });
    else this.active++;
    try {
      return await fn();
    } finally {
      const next = this.queue.shift();
      if (next) next(); // the slot passes straight on
      else this.active--;
    }
  }
}

/** Raised when a call was skipped on purpose. It says nothing about the provider's health. */
export class SkippedCall extends Error {}

export const PROVIDER_TIMEOUT_MS = 5000;
export type GuardResult<T> = { ok: true; value: T } | { ok: false; reason: "open" | "failed" | "skipped" };

export class ProviderGuard {
  constructor(
    private semaphore = new Semaphore(6), private timeoutMs = PROVIDER_TIMEOUT_MS, private makeBreaker = () => new CircuitBreaker(),
    private breakers = new Map<string, CircuitBreaker>(),
  ) {}
  breaker(name: string) {
    let b = this.breakers.get(name);
    if (!b) this.breakers.set(name, (b = this.makeBreaker()));
    return b;
  }
  /** Never throws: a failing provider becomes a value the planner can work around. */
  async run<T>(name: string, requestId: string, fn: (signal: AbortSignal) => Promise<T>): Promise<GuardResult<T>> {
    const breaker = this.breaker(name);
    if (!breaker.tryEnter()) return { ok: false, reason: "open" };
    const signal = AbortSignal.timeout(this.timeoutMs);
    // Covers an adapter that ignores its signal.
    const deadline = new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new UpstreamError("timeout")), { once: true }));
    try {
      const value = await Promise.race([this.semaphore.run(signal, () => fn(signal)), deadline]);
      breaker.success();
      return { ok: true, value };
    } catch (e) {
      if (e instanceof SkippedCall) {
        breaker.success();
        return { ok: false, reason: "skipped" };
      }
      breaker.failure();
      logger.warn("provider.failure", { provider: name, requestId, error: errorMessage(e), breaker: breaker.state });
      return { ok: false, reason: "failed" };
    }
  }
}
