"use client";
import { ChevronDown, LocateFixed } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/choice";
import { CITIES, CITY_IDS, coarse, findCity, HERE, nearestCity, placeLabel, searchCities, STATES, type CityOption } from "@/lib/catalog/cities";
import { cn } from "@/lib/utils";
import type { Draft } from "./store";

type Props = { value: Draft; set: (p: Partial<Draft>) => void; scope: string };

export function CityPicker({ value, set, scope }: Props) {
  const city = value.city ? findCity(value.city) : null;
  const areas = Object.entries(city?.localities ?? {});
  const choose = (id: string) => {
    const ids = Object.keys(findCity(id)?.localities ?? {});
    // Most cities have one starting point, so there is nothing more to ask.
    set({ city: id, locality: ids.length === 1 ? ids[0]! : "", near: undefined });
  };
  return (
    <>
      <Field legend="Which city?" hint="Any city or larger town in India." className="grid gap-3">
        <CityCombobox selected={value.city ?? null} onChoose={choose} />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {CITY_IDS.map((c) => <Choice key={c} name={`${scope}-city`} value={c} checked={value.city === c} onChange={() => choose(c)} className="px-1">{CITIES[c].name}</Choice>)}
        </div>
        <UseLocation onFound={(id, near) => set({ city: id, locality: HERE, near })} />
      </Field>
      {city && value.city && (areas.length > 1 ? (
        <Field legend="Closest area" hint="We only need the neighbourhood, never an address.">
          {value.near && <Choice name={`${scope}-locality`} value={HERE} checked={value.locality === HERE} onChange={() => set({ locality: HERE })}>Near me</Choice>}
          {areas.map(([id, l]) => <Choice key={id} name={`${scope}-locality`} value={id} checked={value.locality === id} onChange={() => set({ locality: id, near: undefined })}>{l.name}</Choice>)}
        </Field>
      ) : <p role="status">Starting from {value.locality === HERE ? placeLabel(value.city, HERE) : `the centre of ${city.name}`}.</p>)}
    </>
  );
}

const show = (o: { name: string; state: string }) => (o.state && o.state !== o.name ? `${o.name}, ${o.state}` : o.name);

/** An editable dropdown following the ARIA combobox pattern. Searching happens on the device. */
function CityCombobox({ selected, onChoose }: { selected: string | null; onChoose: (id: string) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = useMemo(() => (open ? searchCities(text ?? "") : []), [open, text]);
  const current = selected ? findCity(selected) : null;
  const shown = text ?? (current ? show({ name: current.name, state: STATES[current.state ?? ""] ?? "" }) : "");

  const close = () => (setOpen(false), setText(null), setActive(-1));
  const pick = (o: CityOption) => (onChoose(o.id), close());
  const move = (to: number) => {
    setActive(to);
    document.getElementById(`${id}-${to}`)?.scrollIntoView({ block: "nearest" });
  };
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && close()}>
      <label htmlFor={id} className="sr-only">Search for a city</label>
      <input
        ref={input} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off" spellCheck={false} maxLength={40} placeholder="Search all cities" value={shown}
        className="drawn h-14 w-full border-2 border-ink bg-sheet pr-14 pl-4 text-lg placeholder:text-ink-soft"
        onFocus={(e) => e.target.select()}
        onClick={() => setOpen(true)}
        onChange={(e) => (setText(e.target.value), setOpen(true), setActive(-1))}
        onKeyDown={(e) => {
          const choice = options[Math.max(active, 0)];
          if (e.key === "ArrowDown" && open) move(Math.min(active + 1, options.length - 1));
          else if (e.key === "ArrowDown") setOpen(true);
          else if (e.key === "ArrowUp" && open) move(Math.max(active - 1, 0));
          else if (e.key === "Enter" && open && choice) pick(choice);
          else if (e.key === "Escape" && open) close();
          else return;
          e.preventDefault();
          e.stopPropagation();
        }}
      />
      <button type="button" tabIndex={-1} aria-hidden onMouseDown={(e) => e.preventDefault()} onClick={() => (input.current?.focus(), open ? close() : (setText(""), setOpen(true)))} className="absolute top-1 right-1 grid size-12 place-items-center"><ChevronDown aria-hidden className={cn("transition-transform", open && "rotate-180")} /></button>
      <ul id={`${id}-list`} role="listbox" aria-label="Cities" hidden={!open} className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto border-2 border-ink bg-sheet shadow-lg">
        {options.map((o, i) => (
          <li key={o.id} id={`${id}-${i}`} role="option" aria-selected={o.id === selected} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}
            className={cn("flex min-h-12 cursor-pointer items-center px-4 hover:bg-lime-soft", i === active && "bg-lime-soft", o.id === selected && "font-semibold")}>{show(o)}</li>
        ))}
      </ul>
      <p role="status" className={open && options.length === 0 ? "mt-2" : "sr-only"}>{open ? (options.length ? `${options.length} cities` : "No city by that name. Try the nearest larger town.") : ""}</p>
    </div>
  );
}

function UseLocation({ onFound }: { onFound: (city: string, near: { lat: number; lng: number }) => void }) {
  const [state, setState] = useState<"idle" | "busy" | string>("idle");
  const locate = () => {
    if (!("geolocation" in navigator)) return setState("This browser can't share a location. Pick a city instead.");
    setState("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // Rounded here, before it leaves the device.
        const near = coarse({ lat: coords.latitude, lng: coords.longitude });
        const city = nearestCity(near);
        if (!city) return setState("You seem to be away from the cities we cover. Pick one instead.");
        setState("idle");
        onFound(city, near);
      },
      () => setState("We couldn't get your location. Pick a city instead."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600_000 },
    );
  };
  return (
    <div>
      <Button variant="outline" disabled={state === "busy"} onClick={locate}><LocateFixed aria-hidden className="size-5" />{state === "busy" ? "Finding you…" : "Use my location"}</Button>
      <p role="status" className={state === "idle" || state === "busy" ? "sr-only" : "mt-2"}>{state === "idle" || state === "busy" ? "" : state}</p>
    </div>
  );
}
