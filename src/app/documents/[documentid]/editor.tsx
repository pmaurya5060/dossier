"use client";

import {useEditor,EditorContent} from "@tiptap/react";
import { Ruler } from './ruler';

import { useEditorStore } from '@/store/use-editor-store';
import { createDocumentEditorExtensions } from "./editor-extensions";
import type { JSONContent } from '@tiptap/core';
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useEffect, useState } from "react";
import { DocumentAutosave } from "./document-autosave";
import type { DocumentAccessRole } from "@/src/app/lib/document-access";

interface EditorProps {
  documentId: string;
  initialContent: unknown;
  accessRole: DocumentAccessRole;
  readOnly?: boolean;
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

export const Editor=({ documentId, initialContent, accessRole, readOnly = false }: EditorProps)=>{

  const {setEditor, setSaveNow, setSaveStatus, setSaveError}=useEditorStore();
  const isEditable = accessRole !== "viewer" && !readOnly;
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
    editable: isEditable,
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
    extensions: createDocumentEditorExtensions(),
  });
  
  return (
    <div className="min-h-full w-full min-w-0 overflow-x-hidden bg-[#f1f3f4] px-2 sm:px-4 print:overflow-visible print:p-0 print:bg-white">
      <div className="w-full min-w-0">
        {isEditable && <Ruler />}
      </div>
    <div className="flex w-full min-w-0 justify-center py-4 print:py-0 mx-auto print:w-full print:min-w-0">
      <EditorContent editor={editor}/>
    </div>
  </div>
  );
};