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

  it("accepts a page with structured doodle events", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-6",
          order: 5,
          title: field("第六页"),
          chapter: field("手写测试"),
          story: field("保留标准文本语义"),
          assetIds: [],
          caption: field("这句会有手写覆盖"),
          doodles: [
            {
              id: "doodle-1",
              title: "标题手写",
              canvas: { width: 640, height: 150, preset: "wide" },
              placement: {
                x: 84,
                y: 86,
                width: 552,
                height: 128,
                rotation: -1.2,
                zIndex: 1,
              },
              binding: { type: "pageField", field: "title" },
              events: [
                {
                  type: "stroke:start",
                  id: "event-1",
                  at: 1,
                  strokeId: "stroke-1",
                  tool: "pencil",
                  color: "#2f261f",
                  size: 4,
                  point: { x: 10, y: 20, t: 1, pressure: 0.5 },
                },
                {
                  type: "stroke:point",
                  id: "event-2",
                  at: 2,
                  strokeId: "stroke-1",
                  point: { x: 30, y: 40, t: 2, pressure: 0.5 },
                },
                {
                  type: "stroke:end",
                  id: "event-3",
                  at: 3,
                  strokeId: "stroke-1",
                },
              ],
              createdAt: now,
              updatedAt: now,
            },
          ],
          mechanism: {
            id: "mechanism-1",
            templateId: "flip",
            slots: {},
          },
          status: "preview-ready",
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });
});

function field(value: string) {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}
