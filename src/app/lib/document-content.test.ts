import { describe, expect, it } from "vitest";
import {
  MAX_DOCUMENT_CONTENT_BYTES,
  MAX_DOCUMENT_CONTENT_DEPTH,
  MAX_DOCUMENT_CONTENT_NODES,
  validateDocumentContent,
} from "./document-content";

const documentWithText = (text: string) => ({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text }],
    },
  ],
});

describe("validateDocumentContent", () => {
  it("accepts node and mark attributes from the configured editor extensions", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "styled",
              marks: [
                {
                  type: "textStyle",
                  attrs: {
                    color: "rgb(0, 0, 0)",
                    fontSize: "16px",
                    lineHeight: "1.5",
                  },
                },
              ],
            },
          ],
        },
        {
          type: "image",
          attrs: {
            src: "https://example.test/image.gif",
            alt: null,
            title: null,
            width: 320,
            height: 180,
          },
        },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableCell",
                  attrs: {
                    colspan: 1,
                    rowspan: 1,
                    colwidth: null,
                    align: "center",
                  },
                  content: [{ type: "paragraph" }],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(validateDocumentContent(content)).toMatchObject({ valid: true });
  });

  it("accepts valid TipTap JSON at the configured byte limit", () => {
    const emptyDocument = documentWithText("");
    const textLength =
      MAX_DOCUMENT_CONTENT_BYTES -
      new TextEncoder().encode(JSON.stringify(emptyDocument)).byteLength;
    const content = documentWithText("a".repeat(textLength));

    expect(
      new TextEncoder().encode(JSON.stringify(content)).byteLength,
    ).toBe(MAX_DOCUMENT_CONTENT_BYTES);
    expect(validateDocumentContent(content)).toMatchObject({ valid: true });
  });

  it("rejects content just over the configured byte limit", () => {
    const emptyDocument = documentWithText("");
    const textLength =
      MAX_DOCUMENT_CONTENT_BYTES -
      new TextEncoder().encode(JSON.stringify(emptyDocument)).byteLength +
      1;

    expect(
      validateDocumentContent(documentWithText("a".repeat(textLength))),
    ).toMatchObject({
      valid: false,
      error: "Document content must be 512 KiB or smaller.",
    });
  });

  it("accepts the node-count limit and rejects one additional node", () => {
    const atLimit = {
      type: "doc",
      content: Array.from(
        { length: MAX_DOCUMENT_CONTENT_NODES - 1 },
        () => ({ type: "paragraph" }),
      ),
    };
    const overLimit = {
      type: "doc",
      content: [...atLimit.content, { type: "paragraph" }],
    };

    expect(validateDocumentContent(atLimit)).toMatchObject({ valid: true });
    expect(validateDocumentContent(overLimit)).toMatchObject({ valid: false });
  });

  it("rejects content nested beyond the configured depth", () => {
    let node: Record<string, unknown> = { type: "paragraph" };
    for (let depth = 0; depth <= MAX_DOCUMENT_CONTENT_DEPTH; depth += 1) {
      node = { type: "blockquote", content: [node] };
    }

    expect(
      validateDocumentContent({ type: "doc", content: [node] }),
    ).toMatchObject({ valid: false });
  });

  it.each([
    ["empty content", { type: "doc", content: [] }],
    ["unknown nodes", { type: "doc", content: [{ type: "unknown" }] }],
    ["unexpected fields", { type: "doc", content: [], extra: true }],
    [
      "unsafe links",
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "unsafe",
                marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
              },
            ],
          },
        ],
      },
    ],
  ])("rejects %s", (_description, content) => {
    expect(validateDocumentContent(content)).toMatchObject({ valid: false });
  });

  it("accepts durable uploaded-image references and external image URLs", () => {
    expect(
      validateDocumentContent({
        type: "doc",
        content: [
          {
            type: "image",
            attrs: {
              src: "/api/images/storage_id-123",
              assetId: "storage_id-123",
            },
          },
          {
            type: "image",
            attrs: { src: "https://example.test/image.png", assetId: null },
          },
        ],
      }),
    ).toMatchObject({ valid: true });
  });

  it.each([
    ["temporary blob URLs", "blob:https://example.test/image-id", undefined],
    ["unregistered internal image URLs", "/api/images/forged", undefined],
    ["mismatched asset references", "/api/images/other", "asset_id-123"],
  ])("rejects %s", (_label, src, assetId) => {
    expect(
      validateDocumentContent({
        type: "doc",
        content: [
          {
            type: "image",
            attrs: { src, ...(assetId ? { assetId } : {}) },
          },
        ],
      }),
    ).toMatchObject({ valid: false });
  });
});
