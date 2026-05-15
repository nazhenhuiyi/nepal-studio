import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import schema from "../src/shared/schemas/project-document.schema.json";
import sampleProject from "../src/shared/fixtures/sample-project.json";

describe("project document schema", () => {
  it("accepts the empty draft fixture", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);

    expect(validate(sampleProject), JSON.stringify(validate.errors)).toBe(true);
  });
});
