import { create } from "zustand";
import type { NepalProjectDocument, ProjectHandle } from "@shared/types";

type ProjectState = {
  currentProject: ProjectHandle | null;
  document: NepalProjectDocument | null;
  setCurrentProject: (project: ProjectHandle | null) => void;
  setDocument: (document: NepalProjectDocument | null) => void;
};

export const useProjectStore = create<ProjectState>((set) => ({
  currentProject: null,
  document: null,
  setCurrentProject: (currentProject) => set({ currentProject }),
  setDocument: (document) => set({ document }),
}));

