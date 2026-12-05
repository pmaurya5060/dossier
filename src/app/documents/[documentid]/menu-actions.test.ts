import { describe, expect, it, vi } from "vitest";
import { blankDocumentTemplate } from "../../../constants/templates";
import {
  copySelectedText,
  createBlankDocument,
  createFormattingActions,
  cutSelectedText,
  pastePlainText,
} from "./menu-actions";
import type { EditorFormattingCommands } from "./menu-actions";

describe("editor menu actions", () => {
  it("runs the selected formatting commands on the editor chain", () => {
    const calls: string[] = [];
    const chain: EditorFormattingCommands = {
      focus() {
        calls.push("focus");
        return chain;
      },
      setHeading({ level }) {
        calls.push(`heading:${level}`);
        return chain;
      },
      setParagraph() {
        calls.push("paragraph");
        return chain;
      },
      toggleBulletList() {
        calls.push("bullet-list");
        return chain;
      },
      toggleOrderedList() {
        calls.push("ordered-list");
        return chain;
      },
      unsetAllMarks() {
        calls.push("unset-marks");
        return chain;
      },
      clearNodes() {
        calls.push("clear-nodes");
        return chain;
      },
      run() {
        calls.push("run");
        return true;
      },
    };
    const actions = createFormattingActions({ chain: () => chain });

    actions.setHeading(2);
    actions.setParagraph();
    actions.toggleBulletList();
    actions.toggleOrderedList();
    actions.clearFormatting();

    expect(calls).toEqual([
      "focus",
      "heading:2",
      "run",
      "focus",
      "paragraph",
      "run",
      "focus",
      "bullet-list",
      "run",
      "focus",
      "ordered-list",
      "run",
      "focus",
      "unset-marks",
      "clear-nodes",
      "run",
    ]);
  });

  it("creates the canonical blank document with a reusable creation key", async () => {
    const create = vi.fn().mockResolvedValue("document-id");

    await expect(createBlankDocument(create, "retry-key")).resolves.toBe(
      "document-id",
    );
    expect(create).toHaveBeenCalledWith({
      title: blankDocumentTemplate.label,
      content: blankDocumentTemplate.content,
      creationKey: "retry-key",
    });
  });

  it("copies selected text through the clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    await copySelectedText("selected text", writeText);
    await copySelectedText("", writeText);

    expect(writeText).toHaveBeenCalledOnce();
    expect(writeText).toHaveBeenCalledWith("selected text");
  });

  it("deletes a selection only after clipboard writing succeeds", async () => {
    const calls: string[] = [];
    const writeText = vi.fn(async () => {
      calls.push("write");
    });
    const deleteSelection = vi.fn(() => {
      calls.push("delete");
    });

    await cutSelectedText("selected text", writeText, deleteSelection);

    expect(calls).toEqual(["write", "delete"]);
    expect(deleteSelection).toHaveBeenCalledOnce();
    await cutSelectedText("", writeText, deleteSelection);
    expect(deleteSelection).toHaveBeenCalledOnce();
    await expect(
      cutSelectedText(
        "keep this selection",
        vi.fn().mockRejectedValue(new Error("clipboard unavailable")),
        deleteSelection,
      ),
    ).rejects.toThrow("clipboard unavailable");
    expect(deleteSelection).toHaveBeenCalledOnce();
  });

  it("pastes clipboard text and leaves the document unchanged for empty text", async () => {
    const readText = vi
      .fn()
      .mockResolvedValueOnce("pasted text")
      .mockResolvedValueOnce("");
    const insertText = vi.fn();

    await pastePlainText(readText, insertText);
    await pastePlainText(readText, insertText);

    expect(insertText).toHaveBeenCalledOnce();
    expect(insertText).toHaveBeenCalledWith("pasted text");
  });
});
