---
name: nepal-memory-book
description: Use when working inside a Nepal Studio memory-book project to collect private memories, inventory assets, plan page order, choose mechanism pages, fill mechanism content bindings, skin overrides, and settings, update notes/arrangement.md or project.json, or check truthfulness and preview readiness.
---

# Nepal Memory Book

Use this skill whenever the task is about turning user memories and assets into a Nepal Studio memory-book draft.

## First Moves

1. Read the project state before writing: `project.json`, `notes/brief.md`, `notes/memories.md`, `notes/asset-index.md`, and `notes/arrangement.md` when present.
2. If the user is still collecting memories, update notes first and ask focused follow-up questions.
3. If the user asks for arrangement or page writing, read the mechanism catalog and project JSON contract before editing `project.json`.
4. Never edit `runs/`; Nepal Studio owns run logs and chat history.

## References

- For the end-to-end creative flow, read `references/arrangement-workflow.md`.
- For mechanism IDs, content slots, skin/decoration slots, settings, and selection heuristics, read `references/mechanism-catalog.md`.
- For valid `project.json` page/asset/field shapes, read `references/project-json-contract.md`.
- For private-memory truth boundaries and confirmation rules, read `references/truth-boundaries.md`.

## Operating Rules

- Treat `notes/*.md` as creative context and `project.json` as renderable state.
- Do not write unconfirmed private facts as truth. Store AI wording with `origin: "ai"` and `confirmedByUser: false`.
- Bind pages to real asset IDs whenever a page claims to use a user-provided asset.
- Every page needs one main `mechanism.templateId`; use only supported template IDs from the catalog.
- Mechanism-visible user content belongs in `page.mechanism.content`, not legacy fields like `caption` or `hiddenNote`.
- Skin and decoration edits belong in `page.mechanism.skin.overrides`; they must not replace or duplicate content slots.
- Content asset refs must use `source: "project"`; builtin refs are reserved for default skins and skin/decor overrides.
- If a required slot or asset is missing, record the gap instead of inventing content.
