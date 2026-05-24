import type { PageStatus } from "./page";

export type ProjectValidation = {
  projectId: string;
  canPreview: boolean;
  pageResults: PageValidation[];
  globalWarnings: string[];
};

export type PageValidation = {
  pageId: string;
  canPreview: boolean;
  computedStatus: PageStatus;
  missingSlots: string[];
  missingAssets: string[];
  unconfirmedFields: string[];
  truthWarnings: string[];
  semanticWarnings: string[];
};
