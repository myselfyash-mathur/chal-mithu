import Link from "next/link";
import { Mitthu } from "./mitthu";

export const APP_NAME = "Chal Mitthu";

export function Header({ onColour = false }: { onColour?: boolean }) {
  return (
    <header className={onColour ? "" : "grain border-b-2 border-dashed border-rule bg-lime"}>
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link href="/" className="flex min-h-12 items-center gap-2 font-display text-2xl font-extrabold leading-none whitespace-nowrap"><Mitthu className="h-11" />{APP_NAME}</Link>
        <nav aria-label="Main" className="flex">
          <Link href="/stay-in" className="flex min-h-12 items-center px-2 font-medium whitespace-nowrap underline-offset-4 hover:underline">Stay in</Link>
          <Link href="/saved" className="flex min-h-12 items-center px-2 font-medium underline-offset-4 hover:underline">Saved</Link>
        </nav>
      </div>
    </header>
  );
}
export function Footer({ onColour = false }: { onColour?: boolean }) {
  return (
    <footer className={onColour ? "text-ink" : "text-ink-soft"}>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <p>We suggest plans. Booking and payment happen on the partner&apos;s own site. We aren&apos;t affiliated with any of them.</p>
        <p className="mt-1"><Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">Privacy and clearing your data</Link><Link href="/privacy#credits" className="ml-5 inline-flex min-h-11 items-center underline underline-offset-4">Credits</Link></p>
      </div>
    </footer>
  );
}
