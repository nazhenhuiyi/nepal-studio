import type { CreateProjectInput } from "../types/desktop-api";
import {
  PROJECT_SCHEMA_VERSION,
  type NepalProjectDocument,
} from "../types/project";
import { isRecord } from "./record";

export const DEFAULT_PROJECT_NAME = "未命名记忆书";
export const PROJECT_NAME_MAX_LENGTH = 160;

export function normalizeProjectName(value: unknown) {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, PROJECT_NAME_MAX_LENGTH)
    : DEFAULT_PROJECT_NAME;
}

export function normalizeCreateProjectInput(input: unknown): CreateProjectInput {
  const value = isRecord(input) ? input : {};

  return {
    name: normalizeProjectName(value.name),
  };
}

export function createInitialProjectDocument(
  now: string
): NepalProjectDocument {
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    theme: {
      paperPresetId: "warm",
    },
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
  };
}
