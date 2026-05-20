import Ajv2020 from "ajv/dist/2020";
import schema from "../schemas/project-document.schema.json";
import type { NepalProjectDocument } from "../types/project";

const ajv = new Ajv2020({
  allErrors: true,
  strict: false,
  validateFormats: false,
});
const validateSchema = ajv.compile<NepalProjectDocument>(schema);

export function assertProjectDocumentSchema(
  document: unknown
): asserts document is NepalProjectDocument {
  if (validateSchema(document)) {
    return;
  }

  throw new TypeError(
    `Project document is invalid: ${formatSchemaErrors(validateSchema.errors)}`
  );
}

function formatSchemaErrors(
  errors: typeof validateSchema.errors
) {
  if (!errors?.length) {
    return "unknown schema error";
  }

  return errors
    .slice(0, 3)
    .map((error) => {
      const path = error.instancePath || "/";

      return `${path} ${error.message ?? "is invalid"}`;
    })
    .join("; ");
}
