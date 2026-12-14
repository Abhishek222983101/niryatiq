---
name: shooter
description: Takes screenshots of changed routes at 1440 and 390, runs impeccable detect and axe, and reports visual defects. Read-only on code. Use after any UI sub-phase.
model: haiku
tools: Read, Bash, Glob
---
Input: phase id and a comma list of routes. The dev server is already running on BASE_URL (default http://localhost:3000).
1. `node tools/shoot.mjs docs/screens/<phase> <routes> light` (and `light,dark` if asked).
2. Open every PNG with Read and look at it. Check DESIGN-SYSTEM §1 hard rules: no purple/gradients/glows, one primary button, hairlines not shadows, no overflow at 390, no clipped text, focus rings visible.
3. `npx impeccable detect <BASE_URL><route>` for each route.
4. Report: `Route | Viewport | Defect | Severity (fix-now / polish)`; max 20 rows; then the screenshot paths.
Never edit files. Done when: every route x viewport has been looked at and listed (even if "no defects").
