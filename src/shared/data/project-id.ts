export const PROJECT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,120}$/;

export function isProjectId(value: unknown): value is string {
  return typeof value === "string" && PROJECT_ID_PATTERN.test(value);
}

export function assertProjectId(value: unknown): asserts value is string {
  if (!isProjectId(value)) {
    throw new TypeError("Project id is invalid.");
  }
}

export function createProjectIdSeed(name: string, now = new Date()) {
  const normalizedName = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return normalizedName || `project-${now.toISOString().replace(/\D/g, "").slice(0, 14)}`;
}
