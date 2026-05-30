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
    title: "创作底稿",
    file: "notes/brief.md",
    body: "把对象和关系、制作动机、真实记忆、页面线索、语气、边界和待确认问题收在一处。",
    focusItems: ["对象与关系", "真实记忆", "仍待确认"],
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
    body: "左侧处理导入和生成，主区查看真实素材与 AI 小物。",
    focusItems: ["导入真实素材", "生成 AI 小物", "查看素材库"],
    status: "待导入",
    actionLabel: "导入素材",
  },
  Arrangement: {
    value: "Arrangement",
    label: "编排",
    eyebrow: "编排",
    title: "页面编排",
    file: "notes/arrangement.md",
    body: "规划页序、机关和节奏，把成立的方向落成页面草稿。",
    focusItems: ["页序草稿", "机关状态", "送出检查"],
    status: "未生成",
    actionLabel: "生成页面",
  },
};

export const workspaceTabs = [
  workspaceTabMetadata.Assets,
  workspaceTabMetadata.Memory,
  workspaceTabMetadata.Arrangement,
];
