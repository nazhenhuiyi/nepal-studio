import Ajv2020 from "ajv/dist/2020";
import schema from "../schemas/project-document.schema.json";
import type { NepalProjectDocument } from "../types/project";

const ajv = new Ajv2020({
  allErrors: true,
  strict: false,
  validateFormats: false,
});
const validateSchema = ajv.compile<NepalProjectDocument>(schema);

export type ProjectSchemaIssue = {
  path: string;
  message: string;
  keyword: string;
  additionalProperty?: string;
  missingProperty?: string;
};

export type ProjectSchemaValidationResult =
  | {
      ok: true;
      issues: [];
    }
  | {
      ok: false;
      issues: ProjectSchemaIssue[];
      message: string;
    };

export function assertProjectDocumentSchema(
  document: unknown
): asserts document is NepalProjectDocument {
  const result = validateProjectDocumentSchema(document);

  if (result.ok) {
    return;
  }

  throw new TypeError(`Project document is invalid: ${result.message}`);
}

export function validateProjectDocumentSchema(
  document: unknown
): ProjectSchemaValidationResult {
  if (validateSchema(document)) {
    return {
      issues: [],
      ok: true,
    };
  }

  const issues = formatSchemaIssues(validateSchema.errors);

  return {
    issues,
    message: formatSchemaIssueMessage(issues),
    ok: false,
  };
}

function formatSchemaIssues(errors: typeof validateSchema.errors) {
  return (errors ?? []).map((error) => {
    const params = error.params as {
      additionalProperty?: string;
      missingProperty?: string;
    };
    const path = error.instancePath || "/";

    return {
      path,
      message: error.message ?? "is invalid",
      keyword: error.keyword,
      ...(params.additionalProperty
        ? { additionalProperty: params.additionalProperty }
        : {}),
      ...(params.missingProperty
        ? { missingProperty: params.missingProperty }
        : {}),
    };
  });
}

function formatSchemaIssueMessage(issues: ProjectSchemaIssue[]) {
  if (!issues.length) {
    return "unknown schema error";
  }

  return issues
    .slice(0, 6)
    .map((issue) => {
      const suffix = issue.missingProperty
        ? ` (${issue.missingProperty})`
        : issue.additionalProperty
          ? ` (${issue.additionalProperty})`
          : "";

      return `${issue.path} ${issue.message}${suffix}`;
    })
    .join("; ");
}
