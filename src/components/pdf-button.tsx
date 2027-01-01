"use client";
import { FileDown } from "lucide-react";
import { useState } from "react";
import type { PdfContent } from "@/lib/pdf/content";
import { Button } from "./ui/button";

export function PdfButton({ content }: { content: () => PdfContent }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const download = async () => {
    setState("busy");
    try {
      const c = content();
      const { renderPdf } = await import("@/lib/pdf/render");
      const url = URL.createObjectURL(new Blob([new Uint8Array(await renderPdf(c))], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = c.fileName;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState("done");
    } catch {
      setState("error");
    }
  };
  return (
    <>
      <Button variant="dark" disabled={state === "busy"} onClick={() => void download()}><FileDown aria-hidden className="size-5" />{state === "busy" ? "Making the PDF…" : "Download PDF"}</Button>
      <span role="status" className={state === "error" ? "w-full" : "sr-only"}>{state === "done" ? "PDF downloaded." : state === "error" ? "The PDF couldn't be made. Try again." : ""}</span>
    </>
  );
}
