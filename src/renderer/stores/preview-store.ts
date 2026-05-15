import { create } from "zustand";

type PreviewState = {
  activePageId: string | null;
  setActivePageId: (pageId: string | null) => void;
};

export const usePreviewStore = create<PreviewState>((set) => ({
  activePageId: null,
  setActivePageId: (activePageId) => set({ activePageId }),
}));

