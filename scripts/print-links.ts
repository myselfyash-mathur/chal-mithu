/** Prints every partner link the app can produce, for a person to click through before a release. */
import { CITIES, CITY_IDS } from "../src/lib/catalog/cities";
import { bookMyShowLink, districtLink, swiggyCityLink } from "../src/lib/security/links";

for (const city of CITY_IDS) {
  console.log(`\n${CITIES[city].name}`);
  for (const s of ["movies", "events", "plays"] as const) console.log(`  ${bookMyShowLink(city, s)}`);
  console.log(`  ${districtLink(city, "activities")}\n  ${swiggyCityLink(city)}`);
}
