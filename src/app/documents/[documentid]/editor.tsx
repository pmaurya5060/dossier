"use client";

import {useEditor,EditorContent} from "@tiptap/react";
import { TaskItem,TaskList } from "@tiptap/extension-list";
import { TableKit } from '@tiptap/extension-table'
import Image from '@tiptap/extension-image'
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";  
import { TextStyle, FontFamily } from '@tiptap/extension-text-style'
import { TextStyleKit } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-text-style';
import Link from '@tiptap/extension-link'
import { Ruler } from './ruler';

import { useEditorStore } from '@/store/use-editor-store';
import { FontSizeExtension } from '@/src/extensions/font-size';
import { LineHeightExtension } from '@/src/extensions/line-height';
import type { JSONContent } from '@tiptap/core';
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useEffect, useState } from "react";
import { DocumentAutosave } from "./document-autosave";
import type { DocumentAccessRole } from "@/src/app/lib/document-access";

const PersistentImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      assetId: { default: null },
    };
  },
});

interface EditorProps {
  documentId: string;
  initialContent: unknown;
  accessRole: DocumentAccessRole;
}

const normalizeTipTapDoc = (content: unknown): JSONContent => {
  if (
    content &&
    typeof content === "object" &&
    !Array.isArray(content) &&
    (content as Record<string, unknown>).type === "doc"
  ) {
    return content as JSONContent;
  }

  return {
    type: "doc",
    content: [{ type: "paragraph" }],
  };
};

export const Editor=({ documentId, initialContent, accessRole }: EditorProps)=>{

  const {setEditor, setSaveNow, setSaveStatus, setSaveError}=useEditorStore();
  const updateContent = useMutation(api.documents.updateContent);
  const [autosave] = useState(
    () =>
      new DocumentAutosave({
      initialContent: normalizeTipTapDoc(initialContent),
      save: (content) =>
        updateContent({
          id: documentId as Id<"documents">,
          content,
        }),
      onStatusChange: setSaveStatus,
        onValidationError: setSaveError,
      }),
  );

  useEffect(() => {
    autosave.activate();
    setSaveStatus("Saved");
    setSaveError(null);
    const saveNow = () => autosave.saveNow();
    setSaveNow(saveNow);

    return () => {
      setSaveNow(null);
      autosave.dispose();
    };
  }, [autosave, setSaveError, setSaveNow, setSaveStatus]);

  const editor=useEditor({
    content: normalizeTipTapDoc(initialContent),
    editable: accessRole !== "viewer",
    onCreate({editor}){
      setEditor(editor);
    },
    onDestroy(){
      setEditor(null);
    },
    onUpdate({editor}){
      setEditor(editor);
      autosave.update(editor.getJSON());
    },
    onTransaction({editor}){
      setEditor(editor);
    },
    onFocus({editor}){
      setEditor(editor);
    },
    onBlur({editor}){
      setEditor(editor);
    },
    onContentError({editor}){
      setEditor(editor);
    },
    immediatelyRender:false,
    editorProps:{
      attributes:{
         "aria-label": "Document content",
         "aria-multiline": "true",
         style: "padding-left:clamp(20px,6.86vw,56px);padding-right:clamp(20px,6.86vw,56px);",
      class:
        "ProseMirror focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset bg-white border border-[#c7c7c7] shadow-sm min-h-[1056px] w-[816px] max-w-full pt-[72px] pb-[72px] cursor-text print:max-w-none",
      },
    },
    extensions:[
      StarterKit,
      FontSizeExtension,
      LineHeightExtension.configure({
        types:["heading","paragraph"],
        defaultLineHeight:"normal"
      }),
      Link.configure({
        openOnClick:false,
        autolink:true,
        defaultProtocol:"https",
      }),
      TaskItem.configure({
        nested:true
      }),
      TaskList,
      TableKit.configure({
        table: { resizable: true },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Highlight.configure({
        multicolor:true,
      }),
      PersistentImage,
      TextStyle, 
      Color,
      FontFamily,
      TextStyleKit,

    ],
  });
  
  return (
    <div className="min-h-full w-full min-w-0 overflow-x-hidden bg-[#f1f3f4] px-2 sm:px-4 print:overflow-visible print:p-0 print:bg-white">
      <div className="w-full min-w-0">
        <Ruler />
      </div>
    <div className="flex w-full min-w-0 justify-center py-4 print:py-0 mx-auto print:w-full print:min-w-0">
      <EditorContent editor={editor}/>
    </div>
  </div>
  );
};