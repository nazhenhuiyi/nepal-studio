import { isRecord } from "@shared/data/record";
import { renderLibraryAssetGenerationPrompt } from "@shared/prompts/library-asset-generation";
import type {
  ChatImageAttachment,
  LibraryAssetCategory,
  RunProgressEvent,
} from "@shared/types";
import {
  buildCodexInputWithImages,
  CODEX_RUN_TIMEOUT_MS,
  createDefaultCodexThreadOptions,
  formatDuration,
  runCodexJsonTurn,
  type CodexJsonTurnResult,
} from "../codex/codex-runner";
import { mapLibraryCodexThreadEventToProgress } from "../codex-progress";
import {
  formatReferenceImagesForPrompt,
  resolveLibraryReferenceAttachmentPath,
} from "./library-reference-images";

export type PlannedLibraryAsset = {
  title: string;
  description?: string;
  prompt: string;
  tags: string[];
  category: LibraryAssetCategory;
};

type LibraryPlannerAction = "created" | "question" | "suggestion";

type LibraryPlannerValue = {
  action: LibraryPlannerAction;
  reply: string;
  summary: string;
  assets: PlannedLibraryAsset[];
};

export type LibraryPlannerResult = Omit<
  CodexJsonTurnResult<LibraryPlannerValue>,
  "changedFiles"
> & {
  changedFiles?: string[];
};

export type LibraryPlanner = (input: {
  userRequest: string;
  libraryDirectory: string;
  attachments: ChatImageAttachment[];
  resumeThreadId?: string;
  onProgress?: (event: RunProgressEvent) => void;
}) => Promise<LibraryPlannerResult>;

const LIBRARY_ASSET_CATEGORIES = new Set<LibraryAssetCategory>([
  "sticker",
  "background",
  "texture",
  "border",
  "mechanism",
  "other",
]);

const libraryPlannerOutputSchema = {
  type: "object",
  properties: {
    action: {
      type: "string",
      enum: ["created", "question", "suggestion"],
    },
    reply: { type: "string" },
    summary: { type: "string" },
    assets: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          category: {
            type: "string",
            enum: [
              "sticker",
              "background",
              "texture",
              "border",
              "mechanism",
              "other",
            ],
          },
          tags: {
            type: "array",
            items: { type: "string" },
          },
          prompt: { type: "string" },
        },
        required: ["title", "description", "category", "tags", "prompt"],
        additionalProperties: false,
      },
    },
  },
  required: ["action", "reply", "summary", "assets"],
  additionalProperties: false,
} as const;

export async function runCodexLibraryPlanner({
  attachments,
  libraryDirectory,
  onProgress,
  resumeThreadId,
  userRequest,
}: {
  userRequest: string;
  libraryDirectory: string;
  attachments: ChatImageAttachment[];
  resumeThreadId?: string;
  onProgress?: (event: RunProgressEvent) => void;
}): Promise<LibraryPlannerResult> {
  return runCodexJsonTurn({
    input: buildCodexInputWithImages(
      renderLibraryAssetGenerationPrompt({
        reference_images: formatReferenceImagesForPrompt(attachments),
        user_request: userRequest,
      }),
      attachments,
      (attachment) =>
        resolveLibraryReferenceAttachmentPath(libraryDirectory, attachment)
    ),
    mapProgressEvent: mapLibraryCodexThreadEventToProgress,
    onProgress,
    outputSchema: libraryPlannerOutputSchema,
    parseResponse: parseCodexJsonResult,
    resumeThreadId,
    threadOptions: createDefaultCodexThreadOptions({
      sandboxMode: "read-only",
    }),
    timeoutMessage: `Codex 素材规划超过 ${formatDuration(CODEX_RUN_TIMEOUT_MS)}，已自动停止。`,
    workingDirectory: libraryDirectory,
  });
}

function parseCodexJsonResult(value: string): LibraryPlannerValue {
  const parsed = JSON.parse(value);

  if (!isRecord(parsed)) {
    throw new TypeError("Library planner response must be a JSON object.");
  }

  if (
    !isLibraryPlannerAction(parsed.action) ||
    typeof parsed.reply !== "string" ||
    typeof parsed.summary !== "string" ||
    !Array.isArray(parsed.assets) ||
    parsed.assets.length > 6
  ) {
    throw new TypeError(
      "Library planner response does not match the expected shape."
    );
  }

  return {
    action: parsed.action,
    reply: parsed.reply,
    summary: parsed.summary,
    assets: parsed.assets.map(parsePlannedLibraryAsset),
  };
}

function isLibraryPlannerAction(value: unknown): value is LibraryPlannerAction {
  return value === "created" || value === "question" || value === "suggestion";
}

function parsePlannedLibraryAsset(value: unknown): PlannedLibraryAsset {
  if (!isRecord(value)) {
    throw new TypeError("Library planner asset must be a JSON object.");
  }

  if (
    typeof value.title !== "string" ||
    typeof value.description !== "string" ||
    typeof value.prompt !== "string" ||
    !Array.isArray(value.tags) ||
    !isLibraryAssetCategory(value.category)
  ) {
    throw new TypeError(
      "Library planner asset does not match the expected shape."
    );
  }

  const title = value.title.trim().slice(0, 120);
  const prompt = value.prompt.trim().slice(0, 4000);

  if (!title || !prompt) {
    throw new TypeError("Library planner asset title and prompt are required.");
  }

  return {
    title,
    description: value.description.trim().slice(0, 500),
    prompt,
    tags: value.tags
      .map((tag) => {
        if (typeof tag !== "string") {
          throw new TypeError("Library planner asset tag must be a string.");
        }

        return tag.trim().slice(0, 80);
      })
      .filter(Boolean)
      .slice(0, 8),
    category: value.category,
  };
}

export function normalizeLibraryAssetCategory(
  value: unknown
): LibraryAssetCategory {
  return isLibraryAssetCategory(value) ? value : "other";
}

function isLibraryAssetCategory(value: unknown): value is LibraryAssetCategory {
  return (
    typeof value === "string" &&
    LIBRARY_ASSET_CATEGORIES.has(value as LibraryAssetCategory)
  );
}
