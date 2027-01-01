import type { Metadata } from "next";
import { ClearDataButton } from "@/components/data-buttons";
import { TmdbCredit } from "@/components/cards";
import { Footer, Header } from "@/components/site";

export const metadata: Metadata = { title: "Privacy" };
const ITEMS: [string, string][] = [
  ["What we ask for", "Your group size, the kinds of people in it, a budget, a time and a neighbourhood. If you choose “Use my location”, your browser rounds it to about a kilometre before we see it, and we don't store it. What you type in the city search stays on your device. For a night in, who's home and the age band of the youngest person. You pick each one from a list. We never ask for a name, email address, phone number or street address."],
  ["What we keep", "A random session ID in a cookie, so saved plans stay yours. It lasts 30 days. Recent plans are held for 30 minutes so you can save one. A plan is stored only if you choose “Save plan”."],
  ["What we share", "To find real venues we may send your neighbourhood's centre point and a search such as “bowling alley” to a maps or restaurant service. For films we send a genre, language and age rating to TMDB. Posters come through our own server, so TMDB doesn't see your address. If written explanations are on, the choices you picked, without your neighbourhood, go to an AI service. We don't sell data or run advertising trackers."],
  ["What we count", "How many plans are made and saved each day. Those totals aren't linked to you, your session or your network address."],
  ["When you leave", "Partner sites have their own privacy policies. We don't tell them who you are."],
];
const OUT = { target: "_blank", rel: "noopener noreferrer", className: "underline underline-offset-4" } as const;
export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main id="main" className="mx-auto max-w-2xl px-4 py-7 sm:px-6">
        <h1 className="mb-6 text-4xl sm:text-5xl">Privacy</h1>
        {ITEMS.map(([h, p]) => <section key={h} className="mb-6"><h2 className="mb-1 text-xl">{h}</h2><p className="max-w-prose">{p}</p></section>)}
        <ClearDataButton />
        <section id="credits" aria-labelledby="credits-title" className="mt-12">
          <h2 id="credits-title" className="mb-4 text-3xl">Credits</h2>
          <TmdbCredit />
          <ul className="mt-5 grid gap-2">
            <li>Place ratings, reviews and opening hours, where shown: <span translate="no">Google Maps</span>.</li>
            <li>Other places: <a href="https://www.geoapify.com/" {...OUT}>Geoapify</a>, © <a href="https://www.openstreetmap.org/copyright" {...OUT}>OpenStreetMap contributors</a>.</li>
            <li>City list: <a href="https://www.geonames.org/" {...OUT}>GeoNames</a>, <a href="https://creativecommons.org/licenses/by/4.0/" {...OUT}>CC BY 4.0</a>, shortened and with some names updated.</li>
            <li>City areas: <a href="https://whosonfirst.org/docs/licenses/" {...OUT}>Who&apos;s On First</a>, checked against the All India Pincode Directory (Department of Posts, <a href="https://www.data.gov.in/" {...OUT}>data.gov.in</a>, under the Government Open Data License, India). Shortened and with some names tidied.</li>
          </ul>
          <p className="mt-5 max-w-prose text-ink-soft">BookMyShow, District, Swiggy, Instamart and Blinkit are trademarks of their owners. We name them only to say where a link goes. They don&apos;t sponsor, endorse or run this site, and we earn nothing from the links.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
