export const PROJECT_NOTE_PATHS = [
  "brief.md",
  "memories.md",
  "asset-index.md",
  "arrangement.md",
  "plan.md",
] as const;

export type ProjectNotePath = (typeof PROJECT_NOTE_PATHS)[number];

export const PROJECT_NOTE_TEMPLATES: readonly {
  path: ProjectNotePath;
  content: string;
}[] = [
  { path: "brief.md", content: "# Memory Context\n\n" },
  { path: "memories.md", content: "# Memory Notes\n\n" },
  { path: "asset-index.md", content: "# Asset Index\n\n" },
  { path: "arrangement.md", content: "# Arrangement\n\n" },
  { path: "plan.md", content: "# Plan\n\n" },
];
