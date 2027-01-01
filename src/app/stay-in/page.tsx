import type { Metadata } from "next";
import { StayIn } from "@/components/planner/stay-in";
import { Footer, Header } from "@/components/site";

export const metadata: Metadata = { title: "Stay in" };
export default function StayInPage() {
  return (
    <>
      <Header />
      <main id="main" className="mx-auto max-w-2xl px-4 py-7 sm:px-6"><StayIn /></main>
      <div className="pb-24"><Footer /></div>
    </>
  );
}
