export const assetWorkspaceAnchors = {
  library: "asset-workspace-library",
  nextStep: "asset-workspace-next-step",
} as const;

export const assetWorkspaceAnchorItems = [
  {
    id: assetWorkspaceAnchors.nextStep,
    label: "导入与补充",
  },
  {
    id: assetWorkspaceAnchors.library,
    label: "素材库",
  },
] as const;
