import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ClearDataButton, DeletePlanButton } from "@/components/data-buttons";
import { PlanCard } from "@/components/planner/plan-card";
import { Footer, Header } from "@/components/site";
import { buttonVariants } from "@/components/ui/button";
import { clock, dayMonth } from "@/lib/format";
import { listSaved, savingEnabled } from "@/lib/plans/saved";
import { parseSessionId, sessionCookieName } from "@/lib/security/session";

export const metadata: Metadata = { title: "Saved plans" };
export default async function SavedPage() {
  const sid = parseSessionId((await cookies()).get(sessionCookieName())?.value);
  const plans = sid && savingEnabled() ? await listSaved(sid) : [];
  return (
    <>
      <Header />
      <main id="main" className="mx-auto max-w-2xl px-4 py-7 sm:px-6">
        <h1 className="mb-6 text-4xl sm:text-5xl">Saved plans</h1>
        {plans.length === 0 ? (
          <>
            <p className="mb-6 text-lg">{savingEnabled() ? "Nothing saved yet. Make a plan, then choose “Save plan” under it." : "Saving is turned off on this site. You can still make as many plans as you like."}</p>
            <Link href="/plan" className={buttonVariants()}>Make a plan</Link>
          </>
        ) : (
          <>
            <ul className="grid gap-8">
              {plans.map((p) => (
                <li key={p.id}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="font-medium">{p.place}, {dayMonth(p.option.schedule.leave)} at {clock(p.option.schedule.leave)}</p>
                    <DeletePlanButton id={p.id} title={`${p.option.activity.title} in ${p.place}`} />
                  </div>
                  <PlanCard option={p.option} />
                </li>
              ))}
            </ul>
            <div className="mt-10"><ClearDataButton /></div>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
