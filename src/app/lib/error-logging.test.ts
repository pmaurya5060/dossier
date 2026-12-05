import { ConvexError } from "convex/values";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createCorrelationId,
  logUnexpectedFailure,
  resolveCorrelationId,
} from "./error-logging";

describe("error logging", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs operation and correlation ID without error details", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const id = logUnexpectedFailure(
      "documents.autosave",
      new Error("sensitive document content"),
      "b1c4624f-166c-47b8-ae0c-6e45be8234ab",
    );

    expect(id).toBe("b1c4624f-166c-47b8-ae0c-6e45be8234ab");
    expect(log).toHaveBeenCalledOnce();
    const entry = JSON.parse(log.mock.calls[0][0] as string);
    expect(entry).toEqual({
      event: "dossier.error",
      operation: "documents.autosave",
      correlationId: "b1c4624f-166c-47b8-ae0c-6e45be8234ab",
      errorType: "Error",
    });
    expect(log.mock.calls[0][0]).not.toContain("sensitive document content");
  });

  it("does not log expected Convex application errors", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    logUnexpectedFailure(
      "documents.rename",
      new ConvexError("Document title is invalid"),
      "b1c4624f-166c-47b8-ae0c-6e45be8234ac",
    );

    expect(log).not.toHaveBeenCalled();
  });

  it("creates and validates opaque correlation IDs", () => {
    expect(createCorrelationId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(resolveCorrelationId("9a0a9f47-f954-4a2d-b748-b8479f82ec10")).toBe(
      "9a0a9f47-f954-4a2d-b748-b8479f82ec10",
    );
    expect(resolveCorrelationId("user-secret")).not.toBe("user-secret");
    expect(resolveCorrelationId("user-secret")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});
