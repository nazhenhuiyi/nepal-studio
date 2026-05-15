export type ProjectValidation = {
  projectId: string;
  canPreview: boolean;
  pageResults: PageValidation[];
  globalWarnings: string[];
};

export type PageValidation = {
  pageId: string;
  canPreview: boolean;
  missingSlots: string[];
  missingAssets: string[];
  unconfirmedFields: string[];
  truthWarnings: string[];
};

