import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentAutosave, type SaveStatus } from "./document-autosave";
import type { JSONContent } from "@tiptap/core";
import { MAX_DOCUMENT_CONTENT_BYTES } from "../../lib/document-content";

const content = (text: string): JSONContent => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

const flushPromises = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

describe("DocumentAutosave", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("debounces editor updates", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = new DocumentAutosave({
      initialContent: content("Initial"),
      save,
      onStatusChange: vi.fn(),
      debounceMs: 900,
    });

    autosave.update(content("Edited"));
    await vi.advanceTimersByTimeAsync(899);
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await flushPromises();
    expect(save).toHaveBeenCalledWith(content("Edited"));
  });

  it("does not save the initial hydrated content", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = new DocumentAutosave({
      initialContent: content("Hydrated"),
      save,
      onStatusChange: vi.fn(),
    });

    autosave.update(content("Hydrated"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).not.toHaveBeenCalled();
  });

  it("coalesces multiple edits into the latest content", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = new DocumentAutosave({
      initialContent: content("Initial"),
      save,
      onStatusChange: vi.fn(),
    });

    autosave.update(content("First"));
    await vi.advanceTimersByTimeAsync(400);
    autosave.update(content("Second"));
    await vi.advanceTimersByTimeAsync(400);
    autosave.update(content("Latest"));
    await vi.advanceTimersByTimeAsync(900);
    await flushPromises();

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(content("Latest"));
  });

  it("serializes writes and saves edits made during an older request", async () => {
    vi.useFakeTimers();
    let resolveFirst: (() => void) | undefined;
    const save = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    const autosave = new DocumentAutosave({
      initialContent: content("Initial"),
      save,
      onStatusChange: vi.fn(),
    });

    autosave.update(content("Older"));
    await vi.advanceTimersByTimeAsync(900);
    await flushPromises();
    expect(save).toHaveBeenCalledTimes(1);

    autosave.update(content("Newer"));
    await vi.advanceTimersByTimeAsync(900);
    expect(save).toHaveBeenCalledTimes(1);

    resolveFirst?.();
    await flushPromises();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1][0]).toEqual(content("Newer"));
  });

  it("retains failed content and retries successfully", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const statuses: SaveStatus[] = [];
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue(undefined);
    const autosave = new DocumentAutosave({
      initialContent: content("Initial"),
      save,
      onStatusChange: (status) => statuses.push(status),
    });

    autosave.update(content("Unsaved"));
    await vi.advanceTimersByTimeAsync(900);
    await flushPromises();
    expect(statuses).toContain("Save failed");

    await autosave.saveNow();
    expect(save).toHaveBeenLastCalledWith(content("Unsaved"));
    expect(statuses[statuses.length - 1]).toBe("Saved");
  });

  it("uses the same pipeline for manual Save without waiting for debounce", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = new DocumentAutosave({
      initialContent: content("Initial"),
      save,
      onStatusChange: vi.fn(),
    });

    autosave.update(content("Manual"));
    await autosave.saveNow();

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(content("Manual"));
  });

  it("flushes pending content when disposed", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const autosave = new DocumentAutosave({
      initialContent: content("Initial"),
      save,
      onStatusChange: vi.fn(),
    });

    autosave.update(content("Pending"));
    autosave.dispose();
    await flushPromises();

    expect(save).toHaveBeenCalledWith(content("Pending"));
  });

  it("reports oversized edits locally and saves again after they are reduced", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue(undefined);
    const statuses: SaveStatus[] = [];
    const validationErrors: (string | null)[] = [];
    const autosave = new DocumentAutosave({
      initialContent: content("Initial"),
      save,
      onStatusChange: (status) => statuses.push(status),
      onValidationError: (message) => validationErrors.push(message),
    });

    autosave.update(content("a".repeat(MAX_DOCUMENT_CONTENT_BYTES)));
    await autosave.saveNow();
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).not.toHaveBeenCalled();
    expect(statuses).toContain("Save failed");
    expect(validationErrors[validationErrors.length - 1]).toContain("512 KiB");

    autosave.update(content("Reduced"));
    expect(validationErrors[validationErrors.length - 1]).toBeNull();
    await vi.advanceTimersByTimeAsync(900);
    await flushPromises();
    expect(save).toHaveBeenCalledWith(content("Reduced"));
  });
});
