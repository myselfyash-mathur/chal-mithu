import type { ReactNode, RefObject } from "react";

export function Loading() {
  return (
    <div role="status" className="mx-auto max-w-2xl pb-6">
      <p className="mb-6 font-display text-4xl font-extrabold sm:text-5xl">Cooking something up…</p>
      <div aria-hidden className="paper-card grid animate-pulse gap-4 p-5 sm:p-8">
        <div className="h-9 w-4/5 rounded bg-paper" /><div className="h-5 w-full rounded bg-paper" /><div className="h-5 w-2/3 rounded bg-paper" />
        {[0, 1, 2].map((i) => <div key={i} className="mt-4 flex gap-5"><div className="h-6 w-14 rounded bg-paper" /><div className="h-24 flex-1 rounded-xl bg-paper" /></div>)}
      </div>
    </div>
  );
}
export function Message({ heading, title, body, children }: { heading: RefObject<HTMLHeadingElement | null>; title: string; body: string; children: ReactNode }) {
  return (
    <div role="alert" className="mx-auto max-w-2xl py-10">
      <h1 ref={heading} tabIndex={-1} className="text-4xl outline-none">{title}</h1>
      <p className="mt-3 text-lg">{body}</p>
      <div className="mt-6 flex flex-wrap gap-3">{children}</div>
    </div>
  );
}
export const Note = ({ children }: { children: ReactNode }) => <p className="mb-2 border-l-4 border-leaf pl-3">{children}</p>;
