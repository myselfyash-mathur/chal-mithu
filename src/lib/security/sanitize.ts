/**
 * Normalises text that came from outside (venue names, model output).
 * React escapes on render; this removes what escaping does not: control characters,
 * bidirectional overrides that can disguise text, and zero-width characters.
 */
export function sanitizeText(input: string, maxLength: number): string {
  const clean = input
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, (c) => (c === "\n" || c === "\t" ? " " : ""))
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(clean).slice(0, maxLength).join("").trim();
}
