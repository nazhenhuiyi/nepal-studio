export const PROJECT_NOTE_PATHS = [
  "brief.md",
  "asset-index.md",
  "arrangement.md",
  "plan.md",
] as const;

export type ProjectNotePath = (typeof PROJECT_NOTE_PATHS)[number];

export const PROJECT_NOTE_TEMPLATES: readonly {
  path: ProjectNotePath;
  content: string;
}[] = [
  {
    path: "brief.md",
    content: [
      "# 礼物书创作底稿",
      "",
      "## 送给谁",
      "",
      "## 为什么想送",
      "",
      "## 真实记忆",
      "",
      "## 用户原话",
      "",
      "## 可用于页面",
      "",
      "## 怎么说",
      "",
      "## 不能乱写",
      "",
      "## 仍待确认",
      "",
    ].join("\n"),
  },
  { path: "asset-index.md", content: "# Asset Index\n\n" },
  { path: "arrangement.md", content: "# Arrangement\n\n" },
  { path: "plan.md", content: "# Plan\n\n" },
];
