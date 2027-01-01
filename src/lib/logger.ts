type Value = string | number | boolean | null | undefined;
const SECRET_KEY = /(key|token|secret|cookie|authorization|password|header|session|ip$)/i;
const SECRET_VALUE = /(sk-[\w-]{8,}|AIza[\w-]{20,}|Bearer\s+\S+|postgres(ql)?:\/\/\S+|rediss?:\/\/\S+)/g;

function emit(level: "info" | "warn" | "error", event: string, fields: Record<string, Value>) {
  const safe: Record<string, Value> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (SECRET_KEY.test(k)) continue;
    safe[k] = typeof v === "string" ? v.replace(SECRET_VALUE, "[redacted]").slice(0, 1000) : v;
  }
  if (process.env.NODE_ENV === "test") return;
  console[level](JSON.stringify({ level, event, at: new Date().toISOString(), ...safe }));
}
/** Flat fields only, so a request or provider response cannot be logged whole by accident. */
export const logger = {
  info: (event: string, fields: Record<string, Value> = {}) => emit("info", event, fields),
  warn: (event: string, fields: Record<string, Value> = {}) => emit("warn", event, fields),
  error: (event: string, fields: Record<string, Value> = {}) => emit("error", event, fields),
};
export const errorMessage = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : "unknown");
