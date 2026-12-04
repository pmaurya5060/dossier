import { describe, expect, it } from "vitest";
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
});
