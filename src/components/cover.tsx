"use client";
import { useEffect, useState } from "react";
import { Mithu } from "./mithu";

let shown = false;
/** Plays once per visit, not each time someone comes back to the home page. */
export function Cover() {
  const [show] = useState(!shown);
  useEffect(() => void (shown = true), []);
  return show ? <div className="cover" aria-hidden><Mithu className="h-52" /><p className="font-display text-5xl font-extrabold">Chal Mithu</p></div> : null;
}
