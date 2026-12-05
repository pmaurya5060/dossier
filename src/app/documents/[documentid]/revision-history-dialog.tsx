"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { logUnexpectedFailure } from "@/src/app/lib/error-logging";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useMutation, useQuery } from "convex/react";
import { RotateCcwIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { createDocumentEditorExtensions } from "./editor-extensions";

interface RevisionHistoryDialogProps {
  documentId: Id<"documents">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canRestore: boolean;
  beforeRestore?: () => Promise<boolean>;
}

const RevisionPreview = ({ content }: { content: JSONContent }) => {
  const extensions = useMemo(() => createDocumentEditorExtensions(), []);
  const editor = useEditor({
    content,
    editable: false,
    extensions,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "prose max-w-none min-h-64 p-4 focus:outline-none",
      },
    },
  });

  return <EditorContent editor={editor} />;
};

export const RevisionHistoryDialog = ({
  documentId,
  open,
  onOpenChange,
  canRestore,
  beforeRestore,
}: RevisionHistoryDialogProps) => {
  const revisions = useQuery(
    api.documents.listRevisions,
    open ? { id: documentId } : "skip",
  );
  const restoreRevision = useMutation(api.documents.restoreRevision);
  const [selectedId, setSelectedId] =
    useState<Id<"documentRevisions"> | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const selectedRevision =
    revisions?.find((revision) => revision._id === selectedId) ??
    revisions?.[0];

  const restore = async () => {
    if (!selectedRevision || !canRestore || isRestoring) return;

    setIsRestoring(true);
    setErrorMessage(null);
    try {
      const canProceed = await beforeRestore?.();
      if (canProceed === false) {
        setErrorMessage("Save your pending changes before restoring a revision.");
        return;
      }
      await restoreRevision({
        id: documentId,
        revisionId: selectedRevision._id,
      });
      onOpenChange(false);
      window.location.reload();
    } catch (error) {
      logUnexpectedFailure("documents.revisions.restore", error);
      setErrorMessage("Could not restore this revision. Please try again.");
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isRestoring) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="w-[calc(100vw-2rem)] max-w-4xl max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Version history</DialogTitle>
          <DialogDescription>
            View earlier content snapshots and restore one to this document.
            Snapshots are created at most once every five minutes during edits.
          </DialogDescription>
        </DialogHeader>
        {revisions === undefined ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading version history...
          </p>
        ) : revisions === null ? (
          <p role="alert" className="text-sm text-red-600">
            Version history is unavailable.
          </p>
        ) : revisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No earlier revisions are available yet.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
            <div
              aria-label="Document revisions"
              className="flex max-h-80 flex-col gap-1 overflow-y-auto"
            >
              {revisions.map((revision) => (
                <button
                  key={revision._id}
                  type="button"
                  aria-pressed={selectedRevision?._id === revision._id}
                  onClick={() => setSelectedId(revision._id)}
                  className="rounded-md border px-3 py-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {new Date(revision.createdAt).toLocaleString()}
                </button>
              ))}
            </div>
            <div className="max-h-[60vh] overflow-auto rounded-md border bg-white">
              {selectedRevision && (
                <RevisionPreview
                  key={selectedRevision._id}
                  content={selectedRevision.content}
                />
              )}
            </div>
          </div>
        )}
        {errorMessage && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        )}
        <DialogFooter>
          {canRestore && (
            <Button
              type="button"
              disabled={!selectedRevision || isRestoring}
              onClick={() => void restore()}
            >
              <RotateCcwIcon aria-hidden="true" />
              {isRestoring ? "Restoring..." : "Restore revision"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
