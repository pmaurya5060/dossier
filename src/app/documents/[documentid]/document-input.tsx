import { useEditorStore } from "@/store/use-editor-store";

interface DocumentInputProps {
  title: string;
  onRename?: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
}

export const DocumentInput = ({ title, onRename, buttonRef }: DocumentInputProps) => {
  const { saveStatus, saveError, saveNow } = useEditorStore();

  return (
    <div className="flex gap-4">
      {onRename ? (
        <button
          ref={buttonRef}
          type="button"
          onClick={onRename}
          className="max-w-80 truncate text-left text-lg px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          aria-label={`Rename ${title}`}
        >
          {title}
        </button>
      ) : (
        <h1 className="max-w-80 truncate text-left text-lg px-1.5">{title}</h1>
      )}
      <span role="status" aria-live="polite" className="self-center text-xs text-muted-foreground">
        {saveStatus}
      </span>
      {saveError && (
        <span role="alert" className="self-center max-w-80 text-xs text-red-600">
          {saveError}
        </span>
      )}
      {saveStatus === "Save failed" && !saveError && (
        <button
          type="button"
          onClick={() => void saveNow?.()}
          className="self-center text-xs text-blue-600 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          Retry
        </button>
      )}
    </div>
  );
};