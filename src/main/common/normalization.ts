import { randomUUID } from "node:crypto";
import path from "node:path";

export function createTurnId(now: Date | string = new Date()) {
  return `${timestampSeed(now)}-${randomUUID().slice(0, 8)}`;
}

export function createTimestampedId(
  prefix: string,
  now: Date | string = new Date()
) {
  return `${prefix}-${timestampSeed(now)}-${randomUUID().slice(0, 8)}`;
}

export function summarizeTitle(
  content: string,
  fallback: string,
  maxLength = 18
) {
  const firstLine = content.trim().split(/\r?\n/)[0]?.trim() ?? "";

  if (!firstLine) {
    return fallback;
  }

  return firstLine.length > maxLength
    ? `${firstLine.slice(0, maxLength)}...`
    : firstLine;
}

export function normalizeRequiredText(
  value: unknown,
  emptyMessage: string,
  maxLength = 20_000
) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(emptyMessage);
  }

  return value.trim().slice(0, maxLength);
}

export function normalizeRelativePath(value: string) {
  const normalized = value.trim().split(path.sep).join("/");

  if (!normalized || normalized.startsWith("/") || normalized.includes("..")) {
    return "";
  }

  return normalized;
}

function timestampSeed(now: Date | string) {
  const value = typeof now === "string" ? now : now.toISOString();

  return value.replace(/\D/g, "").slice(0, 14);
}
