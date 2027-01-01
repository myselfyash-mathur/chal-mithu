import Link from "next/link";
import { Cover } from "@/components/cover";
import { Mitthu } from "@/components/mitthu";
import { StartLink } from "@/components/planner/start-link";
import { Footer, Header } from "@/components/site";
import { buttonVariants } from "@/components/ui/button";
import { clock, weekday } from "@/lib/format";
import { cn } from "@/lib/utils";

const EXAMPLE = [
  { t: "7:20 pm", title: "Leave", note: "About 20 minutes to get there" },
  { t: "7:40 pm", title: "Bowling", note: "Two games, teams of three" },
  { t: "9:10 pm", title: "North Indian dinner", note: "One big table, shared curries" },
];

export default function Home() {
  const now = new Date();
  return (
    <div className="grain flex min-h-dvh flex-col bg-lime">
      <Cover />
      <Header onColour />
      <main id="main" className="mx-auto grid w-full max-w-5xl flex-1 content-center gap-24 px-4 py-6 sm:px-6 md:grid-cols-[1.25fr_1fr] md:items-center">
        <div>
          <h1 className="text-[2.75rem] sm:text-7xl">It&apos;s {clock(now)} on a {weekday(now)}. What&apos;s the move?</h1>
          <p className="mt-5 max-w-md text-lg">Tell Mitthu who&apos;s coming and what you can spend. You&apos;ll get something to do, somewhere to eat and a plan B before the group chat goes quiet.</p>
          <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap">
            <StartLink />
            <Link href="/stay-in" className={cn(buttonVariants({ variant: "outline" }), "min-h-14 px-7 text-lg")}>Stay in instead</Link>
          </div>
          <p className="mt-4">No sign-up. It takes under a minute.</p>
        </div>
        <section aria-labelledby="example" className="paper-card taped relative rotate-1 p-6 pt-8">
          <Mitthu className="nod absolute -top-[4.6rem] right-3 h-24 md:-top-24 md:h-32" />
          <h2 id="example" className="mb-5 text-2xl">What you&apos;ll get</h2>
          <div className="rail">
            {EXAMPLE.map((s) => [
              <div key={s.t} className="rail-time">{s.t}</div>,
              <div key={s.title} className="rail-stop"><p className="font-display text-lg font-semibold leading-snug">{s.title}</p><p className="text-ink-soft">{s.note}</p></div>,
            ])}
          </div>
        </section>
      </main>
      <Footer onColour />
    </div>
  );
}
