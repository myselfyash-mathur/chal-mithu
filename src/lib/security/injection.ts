import "server-only";
import { logger } from "@/lib/logger";

/**
 * Detection is for monitoring, not protection. Protection is structural: users can
 * only send enums, and venue names are never placed in a prompt.
 */
const PATTERNS: ReadonlyArray<readonly [id: string, re: RegExp]> = [
  ["override_instructions", /\b(ignore|disregard|forget|override)\b.{0,40}\b(previous|prior|above|all|earlier|system)\b.{0,30}\b(instruction|prompt|rule|message|context)/i],
  ["role_change", /\b(you are now|act as|pretend to be|new role|developer mode|jailbreak)\b/i],
  ["prompt_leak", /\b(reveal|print|show|repeat|output)\b.{0,40}\b(system prompt|instructions|secret|api key|token)/i],
  ["fake_turn", /(<\/?(system|assistant|user|tool)\b|\[\/?(INST|SYS)\]|<\|[a-z_]+\|>|^\s*(system|assistant)\s*:)/im],
  ["markup", /<\s*script|javascript:|on(error|load)\s*=/i],
];

export function detectInjection(text: string): string[] {
  const sample = text.slice(0, 4000).normalize("NFKC");
  return PATTERNS.filter(([, re]) => re.test(sample)).map(([id]) => id);
}

/** Logs which rule matched and where. Never the text itself. */
export function reportInjection(source: "request" | "venue_name" | "llm_output", text: string, requestId: string): boolean {
  const patterns = detectInjection(text);
  if (patterns.length === 0) return false;
  logger.warn("security.injection_attempt", { requestId, source, patterns: patterns.join(","), length: text.length });
  return true;
}

/** Collects string keys and values from a rejected body, with hard limits. */
export function collectStrings(value: unknown, depth = 0, out: string[] = []): string[] {
  if (out.length >= 50 || depth > 4) return out;
  if (typeof value === "string") out.push(value.slice(0, 500));
  else if (Array.isArray(value)) value.slice(0, 50).forEach((v) => collectStrings(v, depth + 1, out));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value).slice(0, 50)) {
      out.push(k.slice(0, 200));
      collectStrings(v, depth + 1, out);
    }
  return out;
}
