import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import {
  Color,
  FontFamily,
  TextStyle,
  TextStyleKit,
} from "@tiptap/extension-text-style";
import Link from "@tiptap/extension-link";
import { FontSizeExtension } from "@/src/extensions/font-size";
import { LineHeightExtension } from "@/src/extensions/line-height";

const PersistentImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      assetId: { default: null },
    };
  },
});

export const createDocumentEditorExtensions = () => [
  StarterKit,
  FontSizeExtension,
  LineHeightExtension.configure({
    types: ["heading", "paragraph"],
    defaultLineHeight: "normal",
  }),
  Link.configure({
    openOnClick: false,
    autolink: true,
    defaultProtocol: "https",
  }),
  TaskItem.configure({ nested: true }),
  TaskList,
  TableKit.configure({ table: { resizable: true } }),
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  Highlight.configure({ multicolor: true }),
  PersistentImage,
  TextStyle,
  Color,
  FontFamily,
  TextStyleKit,
];
