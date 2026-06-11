import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";

const tempDirectories = new Set<string>();

export async function createTempDirectory(prefix: string) {
  const directory = await mkdtemp(path.join(os.tmpdir(), prefix));

  tempDirectories.add(directory);

  return directory;
}

afterEach(async () => {
  const directories = [...tempDirectories].reverse();

  tempDirectories.clear();

  await Promise.all(
    directories.map((directory) =>
      rm(directory, { force: true, recursive: true })
    )
  );
});
