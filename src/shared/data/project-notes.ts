export const PROJECT_NOTE_PATHS = [
  "brief.md",
  "memories.md",
  "asset-index.md",
  "arrangement.md",
  "plan.md",
] as const;

export type ProjectNotePath = (typeof PROJECT_NOTE_PATHS)[number];

export function isProjectNotePath(value: unknown): value is ProjectNotePath {
  return (
    typeof value === "string" &&
    PROJECT_NOTE_PATHS.includes(value as ProjectNotePath)
  );
}

export function assertProjectNotePath(
  value: unknown
): asserts value is ProjectNotePath {
  if (!isProjectNotePath(value)) {
    throw new TypeError("Note path is invalid.");
  }
}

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
