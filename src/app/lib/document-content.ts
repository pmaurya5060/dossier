import type { JSONContent } from "@tiptap/core";

export const MAX_DOCUMENT_CONTENT_BYTES = 512 * 1024;
export const MAX_DOCUMENT_CONTENT_NODES = 10_000;
export const MAX_DOCUMENT_CONTENT_DEPTH = 100;
const MAX_ATTRIBUTE_STRING_LENGTH = 2_048;
const nullableAttributes = new Set([
  "textAlign",
  "lineHeight",
  "colwidth",
  "language",
  "alt",
  "title",
  "target",
  "rel",
  "class",
  "color",
  "backgroundColor",
  "fontFamily",
  "fontSize",
  "width",
  "height",
  "align",
  "assetId",
]);

const nodeTypes = new Set([
  "doc",
  "paragraph",
  "text",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "listItem",
  "codeBlock",
  "horizontalRule",
  "hardBreak",
  "taskList",
  "taskItem",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "image",
]);

const markTypes = new Set([
  "bold",
  "italic",
  "strike",
  "code",
  "underline",
  "link",
  "highlight",
  "textStyle",
]);

const nodeAttributes: Record<string, readonly string[]> = {
  doc: [],
  paragraph: ["textAlign", "lineHeight"],
  text: [],
  heading: ["level", "textAlign", "lineHeight"],
  blockquote: [],
  bulletList: [],
  orderedList: ["start"],
  listItem: [],
  codeBlock: ["language"],
  horizontalRule: [],
  hardBreak: [],
  taskList: [],
  taskItem: ["checked"],
  table: [],
  tableRow: [],
  tableHeader: ["colspan", "rowspan", "colwidth", "align"],
  tableCell: ["colspan", "rowspan", "colwidth", "align"],
  image: ["src", "assetId", "alt", "title", "width", "height"],
};

const markAttributes: Record<string, readonly string[]> = {
  bold: [],
  italic: [],
  strike: [],
  code: [],
  underline: [],
  link: ["href", "target", "rel", "class", "title"],
  highlight: ["color"],
  textStyle: ["color", "backgroundColor", "fontFamily", "fontSize", "lineHeight"],
};

const childTypes: Record<string, readonly string[]> = {
  doc: [
    "paragraph", "heading", "blockquote", "bulletList", "orderedList",
    "taskList", "codeBlock", "horizontalRule", "table", "image",
  ],
  paragraph: ["text", "hardBreak"],
  heading: ["text", "hardBreak"],
  blockquote: [
    "paragraph", "heading", "blockquote", "bulletList", "orderedList",
    "taskList", "codeBlock", "horizontalRule", "table", "image",
  ],
  bulletList: ["listItem"],
  orderedList: ["listItem"],
  listItem: [
    "paragraph", "heading", "blockquote", "bulletList", "orderedList",
    "taskList", "codeBlock", "horizontalRule", "table", "image",
  ],
  codeBlock: ["text"],
  taskList: ["taskItem"],
  taskItem: [
    "paragraph", "heading", "blockquote", "bulletList", "orderedList",
    "taskList", "codeBlock", "horizontalRule", "table", "image",
  ],
  table: ["tableRow"],
  tableRow: ["tableHeader", "tableCell"],
  tableHeader: [
    "paragraph", "heading", "blockquote", "bulletList", "orderedList",
    "taskList", "codeBlock", "horizontalRule", "table", "image",
  ],
  tableCell: [
    "paragraph", "heading", "blockquote", "bulletList", "orderedList",
    "taskList", "codeBlock", "horizontalRule", "table", "image",
  ],
  image: [],
  horizontalRule: [],
  hardBreak: [],
  text: [],
};

const requiredContentTypes = new Set([
  "doc",
  "blockquote",
  "bulletList",
  "orderedList",
  "listItem",
  "taskList",
  "taskItem",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isSafeAttributeText = (
  value: unknown,
  maxLength = MAX_ATTRIBUTE_STRING_LENGTH,
): value is string =>
  typeof value === "string" &&
  value.length <= maxLength &&
  !/[\u0000-\u001f\u007f]/.test(value);

const isSafeRelativeOrProtocolUrl = (
  value: unknown,
  protocols: readonly string[],
): value is string => {
  if (!isSafeAttributeText(value) || !value.trim()) {
    return false;
  }

  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(value.trim())?.[1].toLowerCase();
  return scheme === undefined || protocols.includes(scheme);
};

const isSafeColor = (value: unknown) =>
  value === null ||
  (typeof value === "string" &&
    value.length <= 40 &&
    (/^#[\da-f]{3,8}$/i.test(value) ||
      /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([\da-z.,%+\s/-]+\)$/i.test(value) ||
      /^color\([a-z\d-]+ [\da-z.,%+\s/-]+\)$/i.test(value) ||
      /^(?:[a-z]{1,20}|currentcolor)$/i.test(value)));

const isValidAttribute = (key: string, value: unknown) => {
  if (value === null) {
    return nullableAttributes.has(key);
  }

  if (key === "level") {
    return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 6;
  }
  if (key === "start") {
    return Number.isInteger(value) && Math.abs(Number(value)) <= 1_000_000;
  }
  if (key === "colspan" || key === "rowspan") {
    return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 1_000;
  }
  if (key === "checked") {
    return typeof value === "boolean";
  }
  if (key === "colwidth") {
    return (
      value === null ||
      (Array.isArray(value) &&
        value.length <= 1_000 &&
        value.every(
          (width) =>
            width === null ||
            (Number.isInteger(width) && width > 0 && width <= 10_000),
        ))
    );
  }
  if (key === "width" || key === "height") {
    return (
      (typeof value === "number" &&
        Number.isFinite(value) &&
        value > 0 &&
        value <= 10_000) ||
      (isSafeAttributeText(value, 20) &&
        /^\d+(?:\.\d+)?(?:px|%)?$/.test(value))
    );
  }
  if (key === "align") {
    return ["left", "center", "right"].includes(String(value));
  }
  if (key === "textAlign") {
    return ["left", "center", "right", "justify"].includes(String(value));
  }
  if (key === "lineHeight") {
    return (
      isSafeAttributeText(value, 32) &&
      /^(?:normal|\d+(?:\.\d+)?(?:px|em|rem|%)?)$/.test(value)
    );
  }
  if (key === "fontSize") {
    return (
      isSafeAttributeText(value, 32) &&
      /^\d+(?:\.\d+)?(?:px|pt|em|rem|%)$/.test(value)
    );
  }
  if (key === "color" || key === "backgroundColor") {
    return isSafeColor(value);
  }
  if (key === "href") {
    return isSafeRelativeOrProtocolUrl(value, [
      "http",
      "https",
      "mailto",
      "tel",
      "ftp",
    ]);
  }
  if (key === "src") {
    return isSafeRelativeOrProtocolUrl(value, ["http", "https"]);
  }
  if (key === "assetId") {
    return (
      isSafeAttributeText(value, 256) &&
      /^[A-Za-z0-9_-]+$/.test(value)
    );
  }
  if (key === "target") {
    return isSafeAttributeText(value, 256);
  }
  if (key === "fontFamily") {
    return (
      isSafeAttributeText(value, 100) &&
      !/[;{}<>]/.test(value)
    );
  }
  if (key === "language") {
    return isSafeAttributeText(value, 100);
  }
  if (["alt", "title"].includes(key)) {
    return isSafeAttributeText(value);
  }
  if (["rel", "class"].includes(key)) {
    return isSafeAttributeText(value, 256);
  }

  return false;
};

const validateAttributes = (
  type: string,
  value: unknown,
  mark: boolean,
): boolean => {
  if (value === undefined) {
    return true;
  }
  if (!isRecord(value)) {
    return false;
  }

  const allowed = (mark ? markAttributes : nodeAttributes)[type];
  if (!allowed || Object.keys(value).some((key) => !allowed.includes(key))) {
    return false;
  }

  return Object.entries(value).every(([key, attribute]) =>
    isValidAttribute(key, attribute),
  );
};

const validateMark = (value: unknown, itemCount: { value: number }) => {
  if (
    !isRecord(value) ||
    typeof value.type !== "string" ||
    !markTypes.has(value.type)
  ) {
    return false;
  }

  itemCount.value += 1;
  return (
    itemCount.value <= MAX_DOCUMENT_CONTENT_NODES &&
    Object.keys(value).every((key) => key === "type" || key === "attrs") &&
    validateAttributes(value.type, value.attrs, true) &&
    (value.type !== "link" ||
      (isRecord(value.attrs) &&
        isSafeRelativeOrProtocolUrl(value.attrs.href, [
          "http",
          "https",
          "mailto",
          "tel",
          "ftp",
        ])))
  );
};

const validateNode = (
  value: unknown,
  depth: number,
  itemCount: { value: number },
): value is JSONContent => {
  if (
    !isRecord(value) ||
    typeof value.type !== "string" ||
    !nodeTypes.has(value.type) ||
    depth > MAX_DOCUMENT_CONTENT_DEPTH
  ) {
    return false;
  }

  itemCount.value += 1;
  if (
    itemCount.value > MAX_DOCUMENT_CONTENT_NODES ||
    !Object.keys(value).every((key) =>
      ["type", "attrs", "content", "marks", "text"].includes(key),
    ) ||
    !validateAttributes(value.type, value.attrs, false)
  ) {
    return false;
  }

  if (value.type === "text") {
    if (
      typeof value.text !== "string" ||
      value.text.length === 0 ||
      value.content !== undefined
    ) {
      return false;
    }
  } else if (value.text !== undefined) {
    return false;
  }

  const children = childTypes[value.type];
  if (value.content !== undefined) {
    if (
      !Array.isArray(value.content) ||
      children.length === 0 ||
      value.content.some(
        (child) =>
          !isRecord(child) ||
          typeof child.type !== "string" ||
          !children.includes(child.type) ||
          !validateNode(child, depth + 1, itemCount),
      )
    ) {
      return false;
    }
  } else if (requiredContentTypes.has(value.type)) {
    return false;
  }

  if (
    Array.isArray(value.content) &&
    requiredContentTypes.has(value.type) &&
    value.content.length === 0
  ) {
    return false;
  }

  if (
    ["listItem", "taskItem"].includes(value.type) &&
    Array.isArray(value.content) &&
    (!isRecord(value.content[0]) || value.content[0].type !== "paragraph")
  ) {
    return false;
  }

  if (value.type === "doc" && (!Array.isArray(value.content) || value.content.length === 0)) {
    return false;
  }

  if (value.marks !== undefined) {
    if (
      !["text", "hardBreak"].includes(value.type) ||
      !Array.isArray(value.marks) ||
      value.marks.length > markTypes.size ||
      new Set(value.marks.filter(isRecord).map((mark) => mark.type)).size !==
        value.marks.length ||
      value.marks.some((mark) => !validateMark(mark, itemCount))
    ) {
      return false;
    }
  }

  if (value.type === "image") {
    if (!isRecord(value.attrs) || !isSafeRelativeOrProtocolUrl(value.attrs.src, ["http", "https"])) {
      return false;
    }

    return value.attrs.assetId === undefined || value.attrs.assetId === null
      ? !value.attrs.src.startsWith("/api/images/")
      : value.attrs.src === `/api/images/${value.attrs.assetId}`;
  }

  if (value.type === "codeBlock" && Array.isArray(value.content)) {
    return value.content.every(
      (child) => isRecord(child) && child.marks === undefined,
    );
  }

  return true;
};

export type DocumentContentValidation =
  | { valid: true; content: JSONContent }
  | { valid: false; error: string };

export const validateDocumentContent = (
  value: unknown,
): DocumentContentValidation => {
  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return { valid: false, error: "Document content must be valid TipTap JSON." };
  }

  if (
    typeof serialized !== "string" ||
    new TextEncoder().encode(serialized).byteLength > MAX_DOCUMENT_CONTENT_BYTES
  ) {
    return {
      valid: false,
      error: `Document content must be ${MAX_DOCUMENT_CONTENT_BYTES / 1024} KiB or smaller.`,
    };
  }

  const itemCount = { value: 0 };
  if (
    !isRecord(value) ||
    value.type !== "doc" ||
    !validateNode(value, 0, itemCount)
  ) {
    return { valid: false, error: "Document content must be valid TipTap JSON." };
  }

  return { valid: true, content: value };
};
