import { create } from "zustand";
import { type Editor } from "@tiptap/react";

type SaveStatus = "Saving" | "Saved" | "Save failed";

interface EditorState{
  editor: Editor|null;
  saveStatus: SaveStatus;
  saveError: string | null;
  saveNow: (() => Promise<void>) | null;
  setEditor:(editor:Editor|null) => void;
  setSaveStatus:(status:SaveStatus) => void;
  setSaveError:(message:string | null) => void;
  setSaveNow:(saveNow:(() => Promise<void>) | null) => void;
};

export const useEditorStore = create<EditorState>((set) => ({
  editor: null,
  saveStatus: "Saved",
  saveError: null,
  saveNow: null,
  setEditor:(editor)=>set({editor}),
  setSaveStatus:(saveStatus)=>set({saveStatus}),
  setSaveError:(saveError)=>set({saveError}),
  setSaveNow:(saveNow)=>set({saveNow}),
}));