---
name: handoff
description: Use when the owner says "handoff", "ship", "done", "package for the next person", "send it to the team", or when they are ready to stop building and want the next person to take over. Audits the notebook against the code, fills the handoff brief, runs the packager, and produces the package.
---

# Handoff

Goal: give the next person a package that explains what the owner wanted, what exists, what is real, what is broken, and what to do first. No surprises.

Do **not** claim a feature works because the demo shows it. Audit the code and the running app.

## 1. Pre-flight audit

Run:

```bash
node tools/check-docs.mjs
```

Then inspect:

- `docs/04-DELIVERY/CURRENT-STATE.md` — is it honest?
- `docs/03-SYSTEM/SYSTEM-ARCHITECTURE.md` — does it match the code?
- `docs/02-PRODUCT/PRD.md` — does every P0 requirement have an acceptance criterion?
- `docs/02-PRODUCT/WORKFLOWS.md` — is every workflow complete?
- `docs/04-DELIVERY/OPEN-QUESTIONS.md` — what still needs a human answer?
- `.env.example` — does it list every required variable?
- git — is the repo initialised and committed?

Fix the notebook first. A rushed handoff brief is worse than a partial one, because the next person will trust it.

## 2. Run the packager

```bash
node tools/handoff.mjs
```

This creates `handoff/<project>-<timestamp>/` and a `.zip` (or `.tar.gz`). It includes:

- `docs/` — the notebook
- `code/` — snapshot without `node_modules`, `.git`, `.env`, build output
- `kit/` — skills, hooks and tools
- `meta/` — git info, git bundle, diff, env var names, file tree, secret scan
- `manifest.json`

Check `meta/secret-scan.txt`. If a real secret appears, stop and rotate it before sharing.

## 3. Fill the handoff brief

Open `docs/06-HANDOFF/HANDOFF.md` and fill every section. Use evidence, not optimism.

Minimum required:

- executive summary
- what the owner wanted
- what was built
- what is real / mocked / broken
- how to run it
- architecture in one page
- data and accounts
- known bugs and risks
- open questions and assumptions
- what the owner wants next
- how the owner works
- recommended first two weeks for the next person
- handoff checklist

## 4. Re-run the check

```bash
node tools/check-docs.mjs
```

Fix anything that is still `empty` or obviously wrong. `partial` is acceptable if the reason is recorded; `empty` on a critical doc is not.

## 5. Package again if needed

If you changed docs after running the packager, run it again so the archive contains the final notebook.

## 6. Tell the owner

Say:

> "Your handoff package is ready at `handoff/<name>.zip`. It contains the notebook, a code snapshot, the git history, the uncommitted diff, and a one-page brief. Send it to the next person, or push the repo with the notebook included. Do not send your `.env` file or any passwords separately unless the next person asks through a secure channel."

Also tell them:

- what is included
- what is not included (secrets, node_modules, .git internals)
- what they still need to answer
- what happens next

## 7. Handoff checklist

- [ ] `docs/04-DELIVERY/CURRENT-STATE.md` is honest and current.
- [ ] `SYSTEM-ARCHITECTURE.md` matches the code.
- [ ] Every P0 requirement maps to a workflow, screen and test.
- [ ] `.env.example` lists every required variable.
- [ ] No real secret is in the package.
- [ ] The app runs from a clean machine (or the failure is documented).
- [ ] The git bundle and uncommitted diff are included.
- [ ] The owner has confirmed the questions that block the next build.
- [ ] The owner knows what happens next.

## Rules

- Never include `.env`, private keys, or customer personal data in the package.
- Never mark a mocked feature as real.
- Never hand over a notebook that describes a different app than the code.
- If the owner wants to keep building, say what is safe to add and what should wait for the next person.
- If the project is not in git, explain why history matters and offer to initialise it before packaging.
