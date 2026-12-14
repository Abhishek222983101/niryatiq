import { describe, expect, it } from "vitest";
import { JOB_KINDS } from "@/lib/core/types";
import { MODULES, buildRegistry, resetRegistry } from "@/lib/pipeline/registry";

describe("job registry contract", () => {
  it("every job kind is owned by exactly one module", () => {
    const owners = new Map<string, string[]>();
    for (const m of MODULES) for (const k of m.owned) owners.set(k, [...(owners.get(k) ?? []), m.name]);
    for (const k of JOB_KINDS) expect(owners.get(k), `${k} must be owned by exactly one module`).toHaveLength(1);
    expect([...owners.keys()].filter((k) => !(JOB_KINDS as readonly string[]).includes(k))).toEqual([]);
  });
  it("a module handles only kinds it owns, and the registry matches the union of HANDLED_KINDS", () => {
    resetRegistry();
    const reg = buildRegistry();
    for (const m of MODULES) for (const k of m.handled) expect(m.owned, `${m.name} handles ${k} it does not own`).toContain(k);
    const handled = MODULES.flatMap((m) => [...m.handled]).sort();
    expect(reg.kinds().sort()).toEqual(handled);
  });
  it("prints which kinds are still unbuilt per owner (informational)", () => {
    const reg = buildRegistry();
    const pending = MODULES.flatMap((m) => m.owned.filter((k) => !reg.get(k)).map((k) => `${k}[${m.owner}]`));
    console.info(`jobs: ${reg.kinds().length} handled, ${pending.length} pending: ${pending.join(" ")}`);
    expect(reg.kinds().length + pending.length).toBe(JOB_KINDS.length);
  });
});
