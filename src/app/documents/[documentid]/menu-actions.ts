import type { JSONContent } from "@tiptap/core";
import { blankDocumentTemplate } from "../../../constants/templates";

interface BlankDocumentArgs {
  title: string;
  content: JSONContent;
  creationKey: string;
}

export interface EditorFormattingCommands {
  focus(): EditorFormattingCommands;
  setHeading(options: { level: 1 | 2 | 3 }): EditorFormattingCommands;
  setParagraph(): EditorFormattingCommands;
  toggleBulletList(): EditorFormattingCommands;
  toggleOrderedList(): EditorFormattingCommands;
  unsetAllMarks(): EditorFormattingCommands;
  clearNodes(): EditorFormattingCommands;
  run(): boolean;
}

interface EditorFormattingTarget {
  chain(): EditorFormattingCommands;
}

export const createFormattingActions = (
  editor: EditorFormattingTarget | null,
) => ({
  setHeading(level: 1 | 2 | 3) {
    editor?.chain().focus().setHeading({ level }).run();
  },
  setParagraph() {
    editor?.chain().focus().setParagraph().run();
  },
  toggleBulletList() {
    editor?.chain().focus().toggleBulletList().run();
  },
  toggleOrderedList() {
    editor?.chain().focus().toggleOrderedList().run();
  },
  clearFormatting() {
    editor?.chain().focus().unsetAllMarks().clearNodes().run();
  },
});

export const createBlankDocument = <Result,>(
  create: (args: BlankDocumentArgs) => Promise<Result>,
  creationKey: string,
) =>
  create({
    title: blankDocumentTemplate.label,
    content: blankDocumentTemplate.content,
    creationKey,
  });

export const copySelectedText = async (
  text: string,
  writeText: (text: string) => Promise<void>,
) => {
  if (text) await writeText(text);
};

export const cutSelectedText = async (
  text: string,
  writeText: (text: string) => Promise<void>,
  deleteSelection: () => void,
) => {
  if (!text) return;
  await writeText(text);
  deleteSelection();
};

export const pastePlainText = async (
  readText: () => Promise<string>,
  insertText: (text: string) => void,
) => {
  const text = await readText();
  if (text) insertText(text);
};
