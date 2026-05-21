# Arrangement Workflow

## Collect

- Read `notes/brief.md` for recipient, relationship, occasion, tone, creator goal, and boundaries.
- Read `notes/memories.md` for user-confirmed facts and unconfirmed leads.
- Read `notes/asset-index.md` and `project.json.assets` for usable asset IDs, types, tags, dates, people, and suggested uses.
- Separate user facts, visual inference, AI suggestions, and missing confirmations.

## Decide Readiness

Do not arrange a finished book if the project lacks enough material. Prefer asking focused questions when any of these are missing:

- Who the book is for and why it is being made.
- At least a few user-confirmed memory fragments.
- Usable assets or explicit permission to create text-only pages.
- A clear tone and fact boundary.

## Plan

Before editing `project.json`, write or update `notes/arrangement.md` with:

- The intended page order.
- Each page's role in the emotional arc.
- The chosen mechanism and why it fits.
- Bound asset IDs and missing asset IDs.
- Unconfirmed facts or AI wording that still needs user review.

Use varied page roles: opener, anchor photo, hidden reveal, collection, sequence, quiet pause, and ending. Avoid adjacent pages with the same reveal rhythm unless the repetition is intentional.

## Write

Only write `project.json.pages` when the user asks you to create or update the draft, or has accepted the plan.

When writing pages:

- Preserve unrelated existing project fields and assets.
- Use stable page IDs.
- Keep `order` zero-based and contiguous.
- Fill `title`, `chapter`, `story`, `mechanism`, `createdAt`, and `updatedAt`.
- Do not write `status`; Nepal Studio derives it from validation.
- Put required mechanism text and content assets in `mechanism.content`.
- Put skin and decoration overrides only in `mechanism.skin.overrides`.
- Keep content assets and visual assets separate: photos, tickets, chats, and user story evidence go in content slots; paper backgrounds, pockets, frames, boxes, ribbons, and seals go in skin/decoration slots.
- Respect each template slot's accepted asset types and asset group bounds.
- Use `sourceIds` in fields when wording is grounded in specific assets or notes.

## Check

After editing:

- Verify every `assetId` exists in `project.json.assets`.
- Verify every `mechanism.templateId` is supported.
- Verify required content slots are present and non-empty.
- Verify asset group slots meet their `minItems` and `maxItems`.
- Verify content slots do not use builtin asset refs.
- Verify `provenanceRequirement: "user"` slots use user-origin or user-confirmed fields.
- Leave unconfirmed AI private wording as `confirmedByUser: false`.
- Summarize gaps and next user questions in `notes/arrangement.md`.
