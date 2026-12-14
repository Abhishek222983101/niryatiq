/**
 * Builds the handler registry from every module's `register.ts`. This file never changes when a handler is added:
 * the owner of a module fills its own `registerHandlers`.
 */
import { createRegistry, type HandlerRegistry } from "./orchestrator";
import { registerHandlers as mailroom, OWNED_KINDS as mailroomKinds, HANDLED_KINDS as mailroomHandled } from "@/lib/agents/mailroom/register";
import { registerHandlers as reader, OWNED_KINDS as readerKinds, HANDLED_KINDS as readerHandled } from "@/lib/agents/reader/register";
import { registerHandlers as examiner, OWNED_KINDS as examinerKinds, HANDLED_KINDS as examinerHandled } from "@/lib/agents/examiner/register";
import { registerHandlers as customs, OWNED_KINDS as customsKinds, HANDLED_KINDS as customsHandled } from "@/lib/agents/customs/register";
import { registerHandlers as clerk, OWNED_KINDS as clerkKinds, HANDLED_KINDS as clerkHandled } from "@/lib/agents/clerk/register";
import { registerHandlers as dispatcher, OWNED_KINDS as dispatcherKinds, HANDLED_KINDS as dispatcherHandled } from "@/lib/agents/dispatcher/register";
import { registerHandlers as archivist, OWNED_KINDS as archivistKinds, HANDLED_KINDS as archivistHandled } from "@/lib/agents/archivist/register";
import { registerHandlers as platform, OWNED_KINDS as platformKinds, HANDLED_KINDS as platformHandled } from "@/lib/platform/register";
import type { JobKind } from "@/lib/core/types";

export const MODULES = [
  { name: "mailroom", owner: "t1", register: mailroom, owned: mailroomKinds, handled: mailroomHandled },
  { name: "reader", owner: "t1", register: reader, owned: readerKinds, handled: readerHandled },
  { name: "examiner", owner: "t1", register: examiner, owned: examinerKinds, handled: examinerHandled },
  { name: "customs", owner: "t3", register: customs, owned: customsKinds, handled: customsHandled },
  { name: "clerk", owner: "t3", register: clerk, owned: clerkKinds, handled: clerkHandled },
  { name: "dispatcher", owner: "t3", register: dispatcher, owned: dispatcherKinds, handled: dispatcherHandled },
  { name: "archivist", owner: "t3", register: archivist, owned: archivistKinds, handled: archivistHandled },
  { name: "platform", owner: "t3", register: platform, owned: platformKinds, handled: platformHandled },
] as const satisfies ReadonlyArray<{ name: string; owner: "t1" | "t3"; register: (r: HandlerRegistry) => void; owned: readonly JobKind[]; handled: readonly JobKind[] }>;

let cached: HandlerRegistry | null = null;
export function buildRegistry(): HandlerRegistry {
  if (cached) return cached;
  const reg = createRegistry();
  for (const m of MODULES) m.register(reg);
  return (cached = reg);
}
/** tests only */
export const resetRegistry = (): void => { cached = null; };
