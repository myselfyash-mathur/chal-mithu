import type { Metadata } from "next";
import { Planner } from "@/components/planner/planner";
import { Footer, Header } from "@/components/site";

export const metadata: Metadata = { title: "Make a plan" };
export default function PlanPage() {
  return (
    <>
      <Header />
      <main id="main" className="mx-auto max-w-2xl px-4 py-7 sm:px-6"><Planner /></main>
      <div className="pb-20"><Footer /></div>
    </>
  );
}
