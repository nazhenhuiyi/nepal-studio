import type { WorkspaceTab } from "@shared/types/chat";

export type WorkspaceTabMetadata = {
  value: WorkspaceTab;
  label: string;
  eyebrow: string;
  title: string;
  file: string;
  secondaryFile?: string;
  body: string;
  focusItems: string[];
  status: string;
  actionLabel: string;
};

export const workspaceTabMetadata: Record<WorkspaceTab, WorkspaceTabMetadata> = {
  Memory: {
    value: "Memory",
    label: "记忆",
    eyebrow: "记忆",
    title: "创作记忆",
    file: "notes/brief.md",
    secondaryFile: "notes/memories.md",
    body: "收拢对象、关系、制作动机、语气边界和用户确认过的真实记忆。",
    focusItems: ["对象与关系", "真实记忆", "待确认片段"],
    status: "收集中",
    actionLabel: "继续收集",
  },
  Assets: {
    value: "Assets",
    label: "素材",
    eyebrow: "素材",
    title: "素材索引",
    file: "notes/asset-index.md",
    secondaryFile: "assets/original",
    body: "把照片、聊天记录、票据、地点和待追问线索整理成可追溯清单。",
    focusItems: ["素材入口", "来源标记", "建议用途"],
    status: "待导入",
    actionLabel: "导入素材",
  },
  Arrangement: {
    value: "Arrangement",
    label: "编排",
    eyebrow: "编排",
    title: "页面编排",
    file: "notes/arrangement.md",
    secondaryFile: "project.json",
    body: "规划页序、机关、节奏和结构化 project.json 的后续写入方向。",
    focusItems: ["页序草稿", "机关状态", "P0 检查"],
    status: "未生成",
    actionLabel: "生成编排",
  },
};

export const workspaceTabs = [
  workspaceTabMetadata.Assets,
  workspaceTabMetadata.Memory,
  workspaceTabMetadata.Arrangement,
];
