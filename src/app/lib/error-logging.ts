import { ConvexError } from "convex/values";

export type ErrorOperation =
  | "documents.create.template"
  | "documents.create.blank"
  | "documents.delete"
  | "documents.lifecycle"
  | "documents.revisions.restore"
  | "documents.share"
  | "documents.load"
  | "documents.list"
  | "documents.rename"
  | "documents.autosave"
  | "images.upload"
  | "images.insert"
  | "images.upload.register"
  | "images.upload.cleanup"
  | "images.upload.read"
  | "images.proxy.fetch"
  | "images.proxy.content-type";

const CORRELATION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const createCorrelationId = (): string => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

export const resolveCorrelationId = (value?: string | null): string =>
  value && CORRELATION_ID_PATTERN.test(value) ? value : createCorrelationId();

export const logUnexpectedFailure = (
  operation: ErrorOperation,
  error: unknown,
  correlationId?: string,
): string => {
  const resolvedId = resolveCorrelationId(correlationId);

  if (error instanceof ConvexError) {
    return resolvedId;
  }

  console.error(
    JSON.stringify({
      event: "dossier.error",
      operation,
      correlationId: resolvedId,
      errorType: error instanceof Error ? "Error" : "UnknownError",
    }),
  );

  return resolvedId;
};
