/**
 * Rebuilds src/lib/catalog/areas.generated.ts: the neighbourhoods in the area dropdown.
 *   node scripts/build-areas.mjs hoods.jsonl pincode.csv
 * hoods.jsonl comes from scripts/filter-hoods.py (Who's On First). pincode.csv is the All India
 * Pincode Directory (Department of Posts, data.gov.in, GODL-India).
 *
 * Many post offices have a position that is wrong by kilometres (placeholders, or a whole PIN shifted), and
 * offices sharing a PIN are often wrong together. So an office is used only when Who's On First has the same
 * name within 3 km. A missing area is better than one in the wrong place.
 */
import { readFileSync, writeFileSync } from "node:fs";
const [hoodsFile, postFile] = process.argv.slice(2);
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const km = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) * 111.2;
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/w(?=ar|ad)/g, "v").replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u");

/** Same place, spelt differently? Digits must match, so Sector 14 is never Sector 15. */
function alike(a, b) {
  if (a.replace(/\D/g, "") !== b.replace(/\D/g, "") || Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 6 || a[0] !== b[0]) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) row = row.reduce((out, _, j) => [...out, j === 0 ? i : Math.min(out[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))], []);
  return row[b.length] <= (Math.min(a.length, b.length) > 8 ? 2 : 1);
}

// --- the cities, from the files the app uses ---
const source = read("../src/lib/catalog/cities.ts");
const curated = {};
let inCity = null;
for (const line of source.slice(source.indexOf("export const CITIES"), source.indexOf("as const satisfies")).split("\n")) {
  const c = /^ {2}([a-z]+): \{/.exec(line), a = /name: "([^"]+)", lat: ([\d.]+), lng: ([\d.]+)/.exec(line);
  if (c) curated[(inCity = c[1])] = [];
  if (a) curated[inCity].push({ name: a[1], lat: +a[2], lng: +a[3] });
}
const REACH = { jaipur: 16, delhi: 27, mumbai: 32, bengaluru: 20, hyderabad: 20, pune: 15, chennai: 20, kolkata: 16, ahmedabad: 15 };
const cities = Object.entries(curated).map(([id, areas]) => ({ id, big: true, areas, reach: REACH[id], lat: median(areas.map((a) => a.lat)), lng: median(areas.map((a) => a.lng)) }));
const NEXT_TO_METRO = new Set(["Noida", "Greater Noida", "Gurugram", "Ghaziabad", "Faridabad", "Thane", "Navi Mumbai", "Pimpri", "Howrah", "Secunderabad", "Chandigarh", "Kochi", "Panaji"]);
const INDIA = /INDIA = (".*");/.exec(read("../src/lib/catalog/india.generated.ts"))[1];
JSON.parse(INDIA).split(";").forEach((row, i) => {
  const [name, state, lat, lng] = row.split("|");
  cities.push({ id: `${name}-${state}`.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-+/, ""), name, areas: [], near: NEXT_TO_METRO.has(name), reach: NEXT_TO_METRO.has(name) ? 13 : i < 60 ? 11 : i < 350 ? 6 : 3.5, lat: +lat, lng: +lng });
});

// --- post offices ---
const csv = readFileSync(postFile, "utf8").split(/\r?\n/).slice(1).map((l) => (l.match(/"([^"]*)"/g) ?? []).map((x) => x.slice(1, -1)));
const offices = csv.map((r) => ({ name: r[3], pin: r[4], type: r[5], district: r[7] ?? "", state: r[8] ?? "", lat: Number(r[9]), lng: Number(r[10]) }))
  .filter((o) => o.lat > 6 && o.lat < 38 && o.lng > 68 && o.lng < 98);

const NOT_AREAS = /\b(gpo|g\.? ?p\.? ?o|hospital|courts?|collectorate|college|school|university|univ|vishwavidyalaya|vidyalaya|vidya|institute|campus|secretariate?|assembly|legislat\w*|bhava?n|bhawan|building|office|police|lines? ?camp|camp|army|air ?force|iaf|iaf|cisf|crpf|bsf|r\.?s\.?|rly|railway|r\.? ?m\.? ?s|workshop|works|mills?|factory|project|refinery|smelter|centre|center|academy|airport|station|hostel|library|museum|temple|mandir|gurdwara|church|quarters?|head quarters?|hq|stock exchange|exchange|board|corporation|nsh|dso|sorting|parcel|bpc|mdo|speed post|ndc|c\.?p\.?m\.?g|h\.? ?e\.? school|medical|engineering|research|training|depot|dairy|jail|godown|sachivalaya|mantralaya|zoo|ordnance|telegraph|telephone|power house|thermal|sugar|cement|unit|branch|delivery|evening|mukhyalaya|siding|cantt|zone \d+|ward|commission|counter|club|nidhi|complex|lab|laboratory|solutions?|tech|technology|technologies|premier|residence|regency|hotel|society|housing|sectt|polytechnic|armament|aerodrome|aerodrame|parliament|fci|iari|agcr|mpt|best|dely|kty|agency|town hall|cross|chala|shala|nivasa|serviceman|ltd|pvt|company|store|shop|mall|plaza|tower|apartments?|bench|sabha|hal|bank|soudha|inn|sainik|defence estate|taj ?mahal|area|premises|enclosure|establishment|directorate|jetty|aero\w*|radar|port trust|air port|market yard|upaj|mandi|vishram\w*|bhavan|sadan|niketan|gpo|g|borough no|n?dso|ext|municipal|patrika|immunity|studio|games|flats?|zone|port of|zymkhana|indl?|industrial|chowdeshwari|secret heart|msrit|vwtc|grai|asvini|vidhansadan|uchchanyayalay|dharmsala|cum)\b|[a-z](SO|HO|S\.O)$/i;
/** Names built on caste words or that only mean a hamlet. Nobody should meet these in a party app. */
const UNFIT = /chamar|harijan|bhangi|chuhr|dalit|dusadh|musahar|mallah|brahman|thakur|yadav|kurmi|ahir|gadari|\b(purwa|khera|khurd|kalan|tola|tolla|chak|mauza|dhani|majra|para|pur[bv]a|gaon|tilla|pada|wadi|patti|block|plot|pocket|gali|haveli|basti|vasti|wasti|slum|jhuggi|jj|nala|naka)\b|wasti|meghwal|regar|kumhar|dhobi|mochi|balmiki|valmiki|bhil|koli|muslim|hindu|christian|refugee/i;
function clean(raw, city) {
  let s = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\(([^)]*)\)/g, " ").replace(/\b([SHBP])\.? ?O\b\.?/g, " ").replace(/\bS\.B\b/g, " ").replace(/[^A-Za-z0-9 .'-]/g, " ").replace(/\s+/g, " ").trim();
  const name = (city.name ?? city.id).replace(/[^A-Za-z ]/g, "");
  s = s.replace(new RegExp(` (${name}|new delhi|(north|south|east|west|central) delhi)$`, "i"), "").replace(new RegExp(`^${name} (?!(?:gate|road|city|cantt|fort|kotwali|junction)\\b)(?=\\w)`, "i"), "");
  s = s.replace(/^(Bombay|Gurgaon|Calcutta|Madras|Bangalore) (?=\w{4})/i, "").replace(/ (Gurgaon|Bangalore|Calcutta|Mumbai)$/i, "").replace(/(?<!sect?o?r?|phase|stage|block) [1-9]\d$/i, "");
  s = s.replace(/\bP and T\b/i, "P&T").replace(/\bSect?(or|\.)? ?-?(?=\d)/gi, "Sector ").replace(/\bExtn\b\.?/gi, "Extension").replace(/\bBk\b/g, "Block").replace(/\bRd\b\.?/g, "Road").replace(/\bPh ?I\b/g, "Phase 1");
  if (s === s.toUpperCase() || /^[a-z]/.test(s)) s = s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  s = s.replace(/\b([ivx]{1,4})\b/gi, (m) => (/^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i.test(m) ? m.toUpperCase() : m)).replace(/[ .-]+$/, "").trim();
  const ok = s.length >= 3 && s.length <= 32 && /^[A-Z]/.test(s) && !/^\d|[A-Z]{5,}|&/.test(s) && !NOT_AREAS.test(s) && !UNFIT.test(s) && !/^([A-Z]\.? ?){2,}$/.test(s) && key(s) !== key(name) && !/^(city|central|fort|nagar|sector|gate|mail|[a-z]+ [a-z]|colony|main|new colony|cantonment|chowk|secd .*|mini .*|ex\.? .*)$/i.test(s) && !/[A-Z]{2,}[a-z]{3,}|\. ?[A-Z]\.? ?[A-Z][a-z]* ?(marg|road)$/.test(s) && !/^(\w\.? ){2,}/.test(s);
  return ok ? s : null;
}

// --- put every named place on a grid, then give each to the city it is closest to for its size ---
const grid = new Map();
const cell = (p) => `${Math.floor(p.lat * 10)},${Math.floor(p.lng * 10)}`;
const near = (p) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].flatMap((x) => grid.get(`${Math.floor(p.lat * 10) + y},${Math.floor(p.lng * 10) + x}`) ?? []));
const places = [];
const add = (p) => (places.push(p), grid.set(cell(p), [...(grid.get(cell(p)) ?? []), p]));
for (const line of readFileSync(hoodsFile, "utf8").split("\n").filter(Boolean)) {
  const [name, lat, lng, known] = JSON.parse(line);
  add({ name, lat, lng, known, from: known < 0 ? "village" : "hood" });
}
const officeKey = (o) => key(o.name.replace(/\b[SHP]\.? ?O\b\.?.*|\(.*/g, ""));
const confirmed = (o) => near(o).some((p) => p.from !== "post" && key(p.name) === officeKey(o) && km(p, o) < 3);
const urban = offices.filter((o) => o.type !== "BO");
const used = urban.filter(confirmed);
console.log(`${urban.length} town post offices, ${used.length} with a confirmed position`);
for (const o of used) add({ name: o.name, lat: o.lat, lng: o.lng, known: 2, from: "post", district: o.district, state: o.state });

/** Well-known Jaipur areas the gazetteer lacks. The first group agrees with a post office of that name; the second was placed by hand. */
const BY_HAND = { jaipur: [
  ["Jhotwara", 26.945, 75.743], ["Durgapura", 26.847, 75.793], ["Ajmer Road", 26.904, 75.774], ["Amba Bari", 26.943, 75.774], ["Amer", 26.983, 75.852], ["Jawahar Nagar", 26.891, 75.841],
  ["Jhalana Doongri", 26.871, 75.821], ["Murlipura", 26.97, 75.764], ["Sirsi Road", 26.922, 75.69], ["Station Road", 26.922, 75.797], ["Tonk Road", 26.875, 75.8],
  ["Bani Park", 26.93, 75.794], ["Civil Lines", 26.906, 75.784], ["Gopalpura", 26.868, 75.785], ["Pratap Nagar", 26.802, 75.822], ["Sodala", 26.901, 75.773],
] };
const INSIDE = { delhi: (p) => /DELHI/i.test(p?.state ?? ""), mumbai: (p) => /MUMBAI/i.test(p?.district ?? "") };
const offers = new Map(cities.map((c) => [c.id, []]));
const cityGrid = Map.groupBy(cities, (c) => `${Math.floor(c.lat)},${Math.floor(c.lng)}`);
for (const p of places) {
  if (p.from === "village") continue;
  const around = [-1, 0, 1].flatMap((y) => [-1, 0, 1].flatMap((x) => cityGrid.get(`${Math.floor(p.lat) + y},${Math.floor(p.lng) + x}`) ?? []));
  const close = around.map((c) => ({ c, d: km(c, p) })).filter((x) => x.d <= x.c.reach).sort((a, b) => a.d / a.c.reach - b.d / b.c.reach);
  if (!close.length) continue;
  const post = p.from === "post" ? p : near(p).filter((x) => x.from === "post").sort((a, b) => km(a, p) - km(b, p))[0];
  const metro = close.find((x) => INSIDE[x.c.id]?.(post));
  const best = close.find((x) => !INSIDE[x.c.id] && !(x.c.name && INSIDE.delhi(post) && !x.c.id.endsWith("-dl")));
  for (const x of new Set([metro, best])) if (x) offers.get(x.c.id).push({ ...p, d: x.d });
}

const out = [];
let total = 0;
cities.forEach((c, rank) => {
  const merged = new Map();
  for (const [name, lat, lng] of BY_HAND[c.id] ?? []) merged.set(key(name), { name, lat, lng, known: 9, d: 0, from: "hand", score: 9 });
  for (const p of offers.get(c.id)) {
    const name = clean(p.name, c);
    if (!name) continue;
    const k = key(name);
    if (c.areas.some((a) => key(a.name) === k)) continue;
    const old = merged.get(k);
    if (!old) merged.set(k, { ...p, name, score: p.known + (p.from === "post" ? 1 : 0) });
    // Two sources agreeing is the best sign that people use the name. Keep the gazetteer's position.
    else if (km(old, p) < 3) Object.assign(old, { score: old.score + 2, ...(p.from === "hood" && old.from === "post" ? { lat: p.lat, lng: p.lng, from: "hood" } : {}) });
  }
  // "Mattancheri" and "Mattancherry" a few streets apart are one place. Keep the better-known spelling.
  const ranked = [...merged.values()].sort((a, b) => b.score - a.score);
  const distinct = ranked.filter((p, i) => !ranked.slice(0, i).concat(c.areas).some((q) => km(p, q) < 2 && alike(key(p.name), key(q.name))));
  const limit = c.big ? 160 : rank < 70 || c.near ? 70 : rank < 360 ? 25 : 10;
  const list = distinct.sort((a, b) => b.score - (b.d / c.reach) * 3 - (a.score - (a.d / c.reach) * 3)).slice(0, limit).sort((a, b) => a.name.localeCompare(b.name, "en"));
  if (!list.length) return;
  total += list.length;
  out.push(`${c.id}:${list.map((a) => `${a.name}|${a.lat.toFixed(3)}|${a.lng.toFixed(3)}`).join(";")}`);
});
writeFileSync(new URL("../src/lib/catalog/areas.generated.ts", import.meta.url),
  `// Generated by scripts/build-areas.mjs. Who's On First (whosonfirst.org, with GeoNames, CC BY 4.0) and the All India Pincode Directory (Department of Posts, GODL-India).\nexport const AREAS = ${JSON.stringify(out.join("\n"))};\n`);
console.log(`${total} areas in ${out.length} cities`);
