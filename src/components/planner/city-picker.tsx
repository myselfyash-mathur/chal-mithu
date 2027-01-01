"use client";
import { ChevronDown, LocateFixed } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/choice";
import { CITIES, CITY_IDS, coarse, findCity, getLocality, HERE, nearestCity, parseAreas, placeLabel, searchAreas, searchCities, setAreaSource, STATES, type Areas, type CityOption } from "@/lib/catalog/cities";
import { cn } from "@/lib/utils";
import { getAreas } from "./api";
import type { Draft } from "./store";

type Props = { value: Draft; set: (p: Partial<Draft>) => void; scope: string };

/** Areas fetched so far this visit, so going back to a city is instant. */
const loaded = new Map<string, Areas>();
// This file also renders on the server, which has its own, complete list.
if (typeof window !== "undefined") setAreaSource((city) => loaded.get(city) ?? new Map());

/** Null while loading. A failed fetch counts as "no more areas", so the main ones still work. */
function useMoreAreas(city: string | null): Areas | null {
  const [, done] = useState(0);
  useEffect(() => {
    if (!city || loaded.has(city)) return;
    let current = true;
    void getAreas(city).then((row) => {
      if (row !== null) loaded.set(city, parseAreas(row));
      else if (!loaded.has(city)) loaded.set(city, new Map());
      if (current) done((n) => n + 1);
    });
    return () => void (current = false);
  }, [city]);
  return city ? (loaded.get(city) ?? null) : null;
}

export function CityPicker({ value, set, scope }: Props) {
  const city = value.city ? findCity(value.city) : null;
  const more = useMoreAreas(value.city ?? null);
  const main = Object.entries(city?.localities ?? {});
  const only = more?.size === 0 && main.length === 1 ? main[0]![0] : null;
  // Smaller towns have one starting point, so there is nothing to ask.
  useEffect(() => {
    if (only && !value.locality) set({ locality: only });
  }, [only, value.locality, set]);
  const choose = (id: string) => set({ city: id, locality: "", near: undefined });
  const area = value.city && value.locality && value.locality !== HERE && value.locality !== "centre" ? getLocality(value.city, value.locality) : null;
  return (
    <>
      <Field legend="Which city?" hint="Any city or larger town in India." className="grid gap-3">
        <Combobox label="Search for a city" listLabel="Cities" placeholder="Search all cities" selected={value.city ?? null} search={searchCities} onChoose={choose}
          shown={city ? show({ name: city.name, state: STATES[city.state ?? ""] ?? "" }) : ""} count={(n) => `${n} cities`} empty="No city by that name. Try the nearest larger town." />
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {CITY_IDS.map((c) => <Choice key={c} name={`${scope}-city`} value={c} checked={value.city === c} onChange={() => choose(c)} className="px-1">{CITIES[c].name}</Choice>)}
        </div>
        <UseLocation onFound={(id, near) => set({ city: id, locality: HERE, near })} />
      </Field>
      {city && value.city && (only ? (
        <p role="status">Starting from {value.locality === HERE ? placeLabel(value.city, HERE) : `the centre of ${city.name}`}.</p>
      ) : (
        <Field legend="Which area?" hint="We only need the neighbourhood, never an address." className="grid gap-3">
          {more === null ? <p role="status" className="text-ink-soft">Loading areas…</p> : more.size > 0 && (
            <Combobox key={value.city} label="Search for an area" listLabel="Areas" placeholder={`Search all areas in ${city.name}`} selected={value.locality || null} search={(t) => searchAreas(value.city!, t)}
              onChoose={(id) => set({ locality: id, near: undefined })} shown={area?.name ?? ""} count={(n) => `${n} areas`} empty="No area by that name. Try one nearby, or use your location." />
          )}
          <div className="flex flex-wrap gap-2">
            {value.near && <Choice name={`${scope}-locality`} value={HERE} checked={value.locality === HERE} onChange={() => set({ locality: HERE })}>Near me</Choice>}
            {main.map(([id, l]) => <Choice key={id} name={`${scope}-locality`} value={id} checked={value.locality === id} onChange={() => set({ locality: id, near: undefined })}>{l.name}</Choice>)}
          </div>
        </Field>
      ))}
    </>
  );
}

const show = (o: { name: string; state: string }) => (o.state && o.state !== o.name ? `${o.name}, ${o.state}` : o.name);

/** An editable dropdown following the ARIA combobox pattern. Searching happens on the device. */
type ComboProps = { label: string; listLabel: string; placeholder: string; selected: string | null; shown: string; search: (text: string) => CityOption[]; onChoose: (id: string) => void; count: (n: number) => string; empty: string };
function Combobox({ label, listLabel, placeholder, selected, shown: chosen, search, onChoose, count, empty }: ComboProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = open ? search(text ?? "") : [];
  const shown = text ?? chosen;

  // Bring the field up when there's no room below it, or the list would open behind the bottom bar.
  useEffect(() => {
    const e = box.current;
    if (open && e && e.getBoundingClientRect().bottom + 300 > window.innerHeight - 110) e.scrollIntoView({ block: "start" });
  }, [open]);

  const close = () => (setOpen(false), setText(null), setActive(-1));
  const pick = (o: CityOption) => (onChoose(o.id), close());
  const move = (to: number) => {
    setActive(to);
    document.getElementById(`${id}-${to}`)?.scrollIntoView({ block: "nearest" });
  };
  return (
    <div ref={box} className="relative scroll-mt-16" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && close()}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input
        ref={input} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off" spellCheck={false} maxLength={40} placeholder={placeholder} value={shown}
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
      <ul id={`${id}-list`} role="listbox" aria-label={listLabel} hidden={!open} className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto border-2 border-ink bg-sheet shadow-lg">
        {options.map((o, i) => (
          <li key={o.id} id={`${id}-${i}`} role="option" aria-selected={o.id === selected} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}
            className={cn("flex min-h-12 cursor-pointer items-center px-4 hover:bg-lime-soft", i === active && "bg-lime-soft", o.id === selected && "font-semibold")}>{show(o)}</li>
        ))}
      </ul>
      <p role="status" className={open && options.length === 0 ? "mt-2" : "sr-only"}>{open ? (options.length ? count(options.length) : empty) : ""}</p>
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
