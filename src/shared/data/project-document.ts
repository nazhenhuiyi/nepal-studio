import type { CreateProjectInput } from "../types/desktop-api";
import type { Field } from "../types/field";
import {
  PROJECT_SCHEMA_VERSION,
  type BookTone,
  type NepalProjectDocument,
} from "../types/project";
import { isRecord } from "./record";

export const DEFAULT_PROJECT_NAME = "未命名记忆书";
export const PROJECT_NAME_MAX_LENGTH = 160;
export const DEFAULT_TARGET_PAGE_COUNT = 6;

export function createUserField<T>(value: T): Field<T> {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}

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
  projectId: string,
  projectName: string,
  now: string
): NepalProjectDocument {
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    project: {
      id: projectId,
      title: createUserField(projectName),
      recipient: createUserField(""),
      occasion: createUserField(""),
      relationship: createUserField(""),
      tone: createUserField<BookTone>("warm"),
      targetPageCount: DEFAULT_TARGET_PAGE_COUNT,
      creatorGoal: createUserField(""),
      styleIntent: createUserField(""),
    },
    theme: {
      paperPresetId: "warm",
    },
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function readProjectDocumentId(document: unknown) {
  if (!isRecord(document) || !isRecord(document.project)) {
    return null;
  }

  return typeof document.project.id === "string" ? document.project.id : null;
}

export function readProjectDocumentTitle(document: unknown) {
  if (!isRecord(document) || !isRecord(document.project)) {
    return null;
  }

  const title = readFieldStringValue(document.project.title);

  return title ? title.slice(0, PROJECT_NAME_MAX_LENGTH) : null;
}

function readFieldStringValue(field: unknown) {
  if (!isRecord(field) || typeof field.value !== "string") {
    return null;
  }

  const value = field.value.trim();

  return value || null;
}
