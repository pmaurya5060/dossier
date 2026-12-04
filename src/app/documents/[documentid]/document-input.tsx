import { useEditorStore } from "@/store/use-editor-store";

interface DocumentInputProps {
  title: string;
  onRename: () => void;
}

export const DocumentInput = ({ title, onRename }: DocumentInputProps) => {
  const { saveStatus, saveNow } = useEditorStore();

  return (
    <div className="flex gap-4">
      <button
        type="button"
        onClick={onRename}
        className="max-w-80 truncate text-left text-lg px-1.5"
        aria-label={`Rename ${title}`}
      >
        {title}
      </button>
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