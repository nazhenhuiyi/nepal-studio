import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import {
  readProjectNote,
  writeProjectNote,
} from "../src/main/project/project-note-store";

describe("project note store", () => {
  it("reads and writes whitelisted note files", async () => {
    const { dataDirectory, projectId } = await createProjectFixture();

    await expect(
      readProjectNote(dataDirectory, projectId, "brief.md")
    ).resolves.toBe("# Memory Context\n\n");

    await writeProjectNote(
      dataDirectory,
      projectId,
      "brief.md",
      "# Brief\n\nUpdated.\n"
    );

    await expect(
      readProjectNote(dataDirectory, projectId, "brief.md")
    ).resolves.toBe("# Brief\n\nUpdated.\n");
  });

  it("returns empty content for missing note files inside the whitelist", async () => {
    const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-note-"));
    const projectId = "missing-note-test";

    await expect(
      readProjectNote(dataDirectory, projectId, "plan.md")
    ).resolves.toBe("");
  });

  it("rejects note path traversal and unknown note files", async () => {
    const { dataDirectory, projectId } = await createProjectFixture();

    await expect(
      readProjectNote(dataDirectory, projectId, "../project.json")
    ).rejects.toThrow("Note path is invalid");
    await expect(
      writeProjectNote(dataDirectory, projectId, "unknown.md", "")
    ).rejects.toThrow("Note path is invalid");
  });

  it("rejects non-string note content", async () => {
    const { dataDirectory, projectId } = await createProjectFixture();

    await expect(
      writeProjectNote(dataDirectory, projectId, "brief.md", null)
    ).rejects.toThrow("Note content is invalid");
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-note-"));
  const projectId = "note-store-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Note Store Test", projectId);

  return { dataDirectory, projectId };
}
