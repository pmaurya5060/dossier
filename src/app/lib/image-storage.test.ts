import { describe, expect, it } from "vitest";
import {
  getConvexSiteUrl,
  MAX_IMAGE_SIZE_BYTES,
  validateImageBytes,
  validateImageFile,
} from "./image-storage";

describe("image upload validation", () => {
  it("allows supported image types within the server limit", () => {
    expect(validateImageFile({ type: "image/png", size: MAX_IMAGE_SIZE_BYTES })).toBeNull();
  });

  it.each([
    ["unsupported MIME type", { type: "image/svg+xml", size: 100 }, "Choose a JPEG, PNG, WebP, or GIF image."],
    ["oversized image", { type: "image/png", size: MAX_IMAGE_SIZE_BYTES + 1 }, "Images must be 5 MiB or smaller."],
    ["empty image", { type: "image/png", size: 0 }, "The selected image is empty."],
  ])("rejects %s", (_label, file, error) => {
    expect(validateImageFile(file)).toBe(error);
  });

  it("checks the actual image signature against the declared type", () => {
    expect(validateImageBytes(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), "image/gif")).toBe(true);
    expect(validateImageBytes(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), "image/png")).toBe(false);
  });
});

describe("getConvexSiteUrl", () => {
  it("maps Convex cloud deployment URLs to their site endpoint", () => {
    expect(getConvexSiteUrl("https://example.convex.cloud")).toBe(
      "https://example.convex.site",
    );
  });

  it("uses an explicitly configured site URL", () => {
    expect(
      getConvexSiteUrl("https://example.convex.cloud", "https://custom.site"),
    ).toBe("https://custom.site");
  });
});
