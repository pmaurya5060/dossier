import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { validateDocumentContent } from "../app/lib/document-content";
import { templates } from "./templates";

describe("document templates", () => {
  it("provides unique, usable template entries", () => {
    expect(templates.length).toBeGreaterThan(0);

    const ids = templates.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const template of templates) {
      expect(template.label.trim()).not.toBe("");
      expect(template.imageUrl.startsWith("/")).toBe(true);
    }

    expect(templates).toContainEqual(
      expect.objectContaining({
        id: "blank",
        label: "Blank Document",
      }),
    );
  });

  it("provides valid canonical content and an existing asset for every template", () => {
    for (const template of templates) {
      expect(
        validateDocumentContent(template.content),
        `${template.id} content`,
      ).toMatchObject({ valid: true });

      expect(
        existsSync(resolve(process.cwd(), "public", template.imageUrl.slice(1))),
        `${template.id} asset`,
      ).toBe(true);
    }
  });

  it("keeps the blank template as an empty editable TipTap document", () => {
    const blankTemplate = templates.find((template) => template.id === "blank");

    expect(blankTemplate?.content).toEqual({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
  });
});
