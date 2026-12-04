import { useEditorStore } from "@/store/use-editor-store";

export const DocumentInput = () => {
  const { saveStatus, saveNow } = useEditorStore();

  return (
    <div className="flex gap-4">
      <span className="text-lg px-1.5 cursor-pointer truncate">
        Untitled Document
      </span>
      <span role="status" aria-live="polite" className="self-center text-xs text-muted-foreground">
        {saveStatus}
      </span>
      {saveStatus === "Save failed" && (
        <button
          type="button"
          onClick={() => void saveNow?.()}
          className="self-center text-xs text-blue-600 underline"
        >
          Retry
        </button>
      )}
    </div>
  );
};