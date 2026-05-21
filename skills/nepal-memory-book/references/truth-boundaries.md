# Truth Boundaries

Nepal Studio memory books are private artifacts. Trust comes before polish.

## Source Categories

- User fact: stated by the user, uploaded as text, or explicitly confirmed.
- Asset fact: directly represented by an asset or metadata, such as an existing photo file or ticket image.
- Visual inference: a plausible interpretation of an image. Use carefully and mark as unconfirmed unless the user confirms it.
- AI suggestion: generated wording, structure, labels, or decorative interpretation.
- Missing fact: something needed for a stronger page but not yet known.

## Writing Rules

- Do not invent dates, places, conversations, relationship milestones, motivations, or feelings.
- Do not turn visual inference into private fact. Example: a photo may suggest "travel", but not the exact trip story unless confirmed.
- Do not claim a song, quote, nickname, inside joke, promise, or memory is shared unless the user provided it.
- If the user asks for creative help, make the result clearly optional or AI-origin until accepted.

## Confirmation Rules

Use `confirmedByUser: false` for:

- AI-written private wording.
- Any claim based on visual inference.
- Any emotional interpretation the user has not confirmed.
- Any page story that combines facts into a new narrative.

Use `confirmedByUser: true` only when:

- The user supplied the wording or fact.
- The user explicitly accepted an AI suggestion.
- The field is a neutral decorative instruction that does not imply private history.

## Mechanism-Specific Boundaries

- `envelope.letterBody` requires user-origin or user-confirmed text.
- `light-reveal.revealText` should be short and must not introduce unconfirmed private facts.
- `piano.songId` may use a generic tune as a design choice, but do not describe it as "their song" unless confirmed.
- `fortune-draw.fortuneText` can be a general wish, but factual predictions or private claims need confirmation.
- `stop-motion-fireworks.summaryItems` should summarize existing pages or known assets, not introduce new facts.

## Good Gap Language

Prefer:

- "这页适合补一张演唱会日期或城市。"
- "这句是 AI 建议，先放在未确认状态。"
- "照片显示两张票根，但二条城在行程中的位置还需要用户确认。"

Avoid:

- "那天你们一定很感动。"
- "这是你们第一次一起旅行。"
- "这首歌是你们的定情歌。"
