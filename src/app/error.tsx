"use client";
import { Button } from "@/components/ui/button";

/** Shows nothing about the cause. The server log has it, under the digest. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" role="alert" className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-4xl">This page didn&apos;t load</h1>
      <p className="my-4 text-lg">Something went wrong on our side. Your saved plans aren&apos;t affected.</p>
      {error.digest && <p className="mb-6 text-ink-soft">Reference: {error.digest}</p>}
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
