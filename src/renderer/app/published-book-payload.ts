import { PUBLISHED_BOOK_PAYLOAD_ELEMENT_ID } from "@shared/data/published-book";
import type { PublishedBookPayload } from "@shared/types";

export function readPublishedBookPayload(
  documentRef: Document = document
): PublishedBookPayload | null {
  const element = documentRef.getElementById(PUBLISHED_BOOK_PAYLOAD_ELEMENT_ID);
  const text = element?.textContent?.trim();

  if (!text) {
    return null;
  }

  return parsePublishedBookPayload(text);
}

export function parsePublishedBookPayload(
  value: string
): PublishedBookPayload | null {
  try {
    const payload = JSON.parse(value) as unknown;

    if (!isPublishedBookPayload(payload)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

function isPublishedBookPayload(
  value: unknown
): value is PublishedBookPayload {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<PublishedBookPayload>;

  return (
    candidate.schemaVersion === 1 &&
    typeof candidate.projectTitle === "string" &&
    typeof candidate.exportedAt === "string" &&
    Boolean(candidate.document) &&
    typeof candidate.document === "object" &&
    Array.isArray(candidate.document.assets) &&
    Array.isArray(candidate.document.pages)
  );
}
