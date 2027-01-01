"use client";
import { useEffect, useState } from "react";
import { Mitthu } from "./mitthu";

let shown = false;
/** Plays once per visit, not each time someone comes back to the home page. */
export function Cover() {
  const [show] = useState(!shown);
  useEffect(() => void (shown = true), []);
  return show ? <div className="cover" aria-hidden><Mitthu className="h-52" /><p className="font-display text-5xl font-extrabold">Chal Mitthu</p></div> : null;
}
