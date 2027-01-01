"use client";
import { Results } from "./results";
import { usePlanner } from "./store";
import { Wizard } from "./wizard";

export function Planner() {
  const editing = usePlanner((s) => s.status === "editing");
  return editing ? <Wizard /> : <Results />;
}
