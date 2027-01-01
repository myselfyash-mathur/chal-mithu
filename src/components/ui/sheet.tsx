"use client";
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Bottom sheet on phones, centred dialog on larger screens, or a panel from the side. Built on the native
 * <dialog> element, which traps focus and closes on Escape without injecting the
 * inline styles that a strict CSP would block.
 */
export function Sheet({ open, onClose, title, side = false, className = "", children }: { open: boolean; onClose: () => void; title: string; side?: boolean; className?: string; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`${side ? "sheet drawer" : "sheet"} ${className}`} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="flex min-h-0 flex-col">
        <div className="flex items-center px-5 pt-4 pb-2 sm:px-7 justify-between gap-4">
          <h2 id={id} className="text-2xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-12 place-items-center rounded-full hover:bg-paper">
            <X aria-hidden />
          </button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}
