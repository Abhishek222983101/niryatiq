# Data model
Prototype: no database. Schemas are zod types in `src/lib/schema.ts`, documented in `SYSTEM-ARCHITECTURE.md §4`. Files live in `data/` (see §6 layout). Client state (profile, shipments, ticked items) in localStorage key `niryatiq.v1`. Vision schema: `VISION-ARCHITECTURE.md §9.3`.
