import "server-only";
import { AREAS } from "./areas.generated";
import { findCity, parseAreas, setAreaSource } from "./cities";

/**
 * The full area list stays on the server: it is far larger than any one visitor needs, and a
 * request is only ever checked against this copy. Import this file wherever an area id is validated.
 */
let rows: Map<string, string> | undefined;
export function areaRow(city: string): string {
  rows ??= new Map(AREAS.split("\n").map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1)]));
  return findCity(city) ? (rows.get(city) ?? "") : "";
}
const parsed = new Map<string, ReturnType<typeof parseAreas>>();
setAreaSource((city) => {
  const known = parsed.get(city);
  if (known) return known;
  const made = parseAreas(areaRow(city));
  if (parsed.size < 200) parsed.set(city, made);
  return made;
});
