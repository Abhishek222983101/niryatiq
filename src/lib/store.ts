"use client";
import personas from "@data/demo/personas.json";
import type { ShipmentInput } from "./schema";

export type Shipment = ShipmentInput & { id: string; hs8: string; label: string; created: number };

const KEY = "niryatiq.v1";

export type DocCheck = { issues: number; ids: string[]; at: number };
type State = { shipments: Record<string, Shipment>; ticks: Record<string, string[]>; docChecks?: Record<string, DocCheck> };

export const DEMO: Record<string, Shipment> = {
  "demo-ramesh": {
    id: "demo-ramesh",
    label: `${personas.ramesh.business}, ${personas.ramesh.city}`,
    product: personas.ramesh.product,
    destination: personas.ramesh.destination,
    mode: "sea",
    fob_inr: personas.ramesh.fob_inr,
    qty: personas.ramesh.qty,
    unit: personas.ramesh.unit,
    msme: true,
    hs8: "61091000",
    created: 0,
  },
  "demo-priya": {
    id: "demo-priya",
    label: `${personas.priya.business}, ${personas.priya.city}`,
    product: personas.priya.product,
    destination: personas.priya.destination,
    mode: "sea",
    fob_inr: personas.priya.fob_inr,
    qty: personas.priya.qty,
    unit: personas.priya.unit,
    msme: true,
    hs8: "73181500",
    created: 0,
  },
};

function read(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {
    /* storage blocked: fall through */
  }
  return { shipments: {}, ticks: {} };
}
function write(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: the session still works in memory */
  }
}

export function getShipment(id: string): Shipment | null {
  return read().shipments[id] ?? DEMO[id] ?? null;
}
export function saveShipment(s: Shipment) {
  const st = read();
  st.shipments[s.id] = s;
  write(st);
}
export function getTicks(id: string): string[] {
  return read().ticks[id] ?? [];
}
export function setTicks(id: string, ticks: string[]) {
  const st = read();
  st.ticks[id] = ticks;
  write(st);
}
export function newId() {
  return Math.random().toString(36).slice(2, 10);
}

export function listShipments(): Shipment[] {
  return Object.values(read().shipments).sort((a, b) => b.created - a.created);
}

export function getDocCheck(id: string): DocCheck | null {
  return read().docChecks?.[id] ?? null;
}
export function setDocCheck(id: string, c: DocCheck) {
  const st = read();
  st.docChecks = { ...(st.docChecks ?? {}), [id]: c };
  write(st);
}
