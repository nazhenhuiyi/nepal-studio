# Project JSON Contract

`project.json` is renderable state. Keep creative reasoning in `notes/*.md`.

## Field

Use this shape for text and structured user-facing values:

```json
{
  "value": "string or array",
  "origin": "user | ai",
  "confirmedByUser": true,
  "sourceIds": ["optional-source-id"]
}
```

Rules:

- User-provided or explicitly confirmed content: `origin: "user"`, `confirmedByUser: true`.
- AI wording not yet approved: `origin: "ai"`, `confirmedByUser: false`.
- AI decorative labels that are not private facts may be `origin: "ai"` but still need confirmation if they imply personal history.

## Slot Values

Text slot:

```json
{ "type": "text", "field": { "value": "text", "origin": "ai", "confirmedByUser": false } }
```

Single asset slot:

```json
{ "type": "asset", "assetId": "asset_id_from_project_assets" }
```

Asset group slot:

```json
{ "type": "assetGroup", "assetIds": ["asset_id_1", "asset_id_2"] }
```

## Page

Every page should include:

- `id`: stable string.
- `order`: zero-based page order.
- `title`, `chapter`, `story`: fields.
- `assetIds`: all assets used as the page's primary material.
- `mechanism.id`: stable mechanism instance ID.
- `mechanism.templateId`: supported template ID.
- `mechanism.settings`: only when the mechanism supports settings.
- `mechanism.slots`: slot values keyed by slot ID.
- `visualNote` and `creatorNote`: optional fields.
- `createdAt` and `updatedAt`: ISO timestamps.

Do not write `status`; Nepal Studio derives page status from validation.

## Asset Binding

- If a page visually uses an asset, include it in both `page.assetIds` and the relevant mechanism slot.
- Do not reference files directly from pages. Reference asset IDs from `project.json.assets`.
- If the page needs an asset that does not exist, record the missing asset in `notes/arrangement.md` and ask the user.

## Preservation

When editing:

- Preserve existing assets unless the user explicitly asks to remove or rewrite them.
- Preserve unrelated pages and fields.
- Do not touch `runs/`.
- Keep JSON pretty-printed with two-space indentation and a trailing newline.
