import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-4xl">There&apos;s no page here</h1>
      <p className="my-6 text-lg">The address may be mistyped, or the page has moved.</p>
      <Link href="/plan" className={buttonVariants()}>Make a plan</Link>
    </main>
  );
}
