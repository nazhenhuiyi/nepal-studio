import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import {
  createInitialProjectDocument,
  normalizeCreateProjectInput,
  PROJECT_NAME_MAX_LENGTH,
} from "../src/shared/data/project-document";
import {
  assertProjectId,
  createProjectIdSeed,
  isProjectId,
} from "../src/shared/data/project-id";
import {
  PROJECT_NOTE_PATHS,
  PROJECT_NOTE_TEMPLATES,
} from "../src/shared/data/project-notes";
import {
  normalizeProjectWorkspaceState,
  normalizeProjectWorkspaceStates,
} from "../src/shared/data/workspace-state";
import schema from "../src/shared/schemas/project-document.schema.json";

describe("shared project data helpers", () => {
  it("creates a schema-valid initial project document", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const document = createInitialProjectDocument("2026-05-17T00:00:00.000Z");

    expect(validate(document), JSON.stringify(validate.errors)).toBe(true);
    expect(document).not.toHaveProperty("project");
  });

  it("normalizes create-project input at the API boundary", () => {
    const longName = `  ${"A".repeat(PROJECT_NAME_MAX_LENGTH + 10)}  `;

    expect(normalizeCreateProjectInput({ name: longName }).name).toBe(
      "A".repeat(PROJECT_NAME_MAX_LENGTH)
    );
    expect(normalizeCreateProjectInput({ name: "   " }).name).toBe(
      "未命名记忆书"
    );
    expect(normalizeCreateProjectInput(null).name).toBe("未命名记忆书");
  });

  it("keeps project id parsing centralized", () => {
    expect(isProjectId("project_1-2")).toBe(true);
    expect(isProjectId("../project")).toBe(false);
    expect(() => assertProjectId("../project")).toThrow("Project id is invalid");
    expect(createProjectIdSeed("毕业 礼物!", new Date("2026-05-17T00:00:00Z"))).toBe(
      "project-20260517000000"
    );
    expect(createProjectIdSeed("Nepal Studio")).toBe("nepal-studio");
  });

  it("normalizes persisted workspace state without touching chat runtime data", () => {
    expect(
      normalizeProjectWorkspaceState({
        currentTab: "Arrangement",
        pageId: "  page-1  ",
      })
    ).toEqual({
      currentTab: "Arrangement",
      pageId: "page-1",
    });
    expect(normalizeProjectWorkspaceState({ currentTab: "Unknown" })).toBeNull();
    expect(
      normalizeProjectWorkspaceStates({
        "project-1": { currentTab: "Memory" },
        "../bad": { currentTab: "Assets" },
        "project-2": { currentTab: "Unknown" },
      })
    ).toEqual({
      "project-1": { currentTab: "Memory" },
    });
  });

  it("keeps note paths and scaffold templates aligned", () => {
    expect(PROJECT_NOTE_TEMPLATES.map((template) => template.path)).toEqual(
      PROJECT_NOTE_PATHS
    );
  });
});
