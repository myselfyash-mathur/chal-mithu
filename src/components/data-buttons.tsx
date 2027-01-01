"use client";
import { useState, useTransition } from "react";
import { clearMyDataAction, deletePlanAction, type ActionResult } from "@/app/actions";
import { usePlanner } from "@/components/planner/store";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export function DeletePlanButton({ id, title }: { id: string; title: string }) {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<ActionResult | null>(null);
  return (
    <>
      <Button variant="quiet" disabled={pending} aria-label={`Delete plan: ${title}`} onClick={() => start(async () => setRes(await deletePlanAction(id)))}>{pending ? "Deleting…" : "Delete"}</Button>
      {res && !res.ok && <p role="alert">{res.message}</p>}
    </>
  );
}
export function ClearDataButton() {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [res, setRes] = useState<ActionResult | null>(null);
  const startOver = usePlanner((s) => s.startOver);
  return (
    <>
      <Button variant="dark" onClick={() => setOpen(true)}>Clear my data</Button>
      <p role="status" className="mt-3">{res?.message}</p>
      <Sheet open={open} onClose={() => setOpen(false)} title="Clear your data?">
        <div className="px-5 pb-6 sm:px-7">
        <p>This deletes your saved plans and your anonymous session. It can&apos;t be undone.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button disabled={pending} onClick={() => start(async () => {
            const r = await clearMyDataAction({});
            if (r.ok) startOver();
            setRes(r);
            setOpen(false);
          })}>{pending ? "Clearing…" : "Clear my data"}</Button>
          <Button variant="outline" onClick={() => setOpen(false)}>Keep it</Button>
        </div>
        </div>
      </Sheet>
    </>
  );
}
