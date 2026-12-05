"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { DocumentLifecycleStatus } from "@/src/app/lib/document-access";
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
import { useMutation } from "convex/react";
import { useState } from "react";

const lifecycleCopy: Record<
  DocumentLifecycleStatus,
  { title: string; description: string; action: string }
> = {
  active: {
    title: "Restore document?",
    description: "The document will return to the active list and team access will resume.",
    action: "Restore",
  },
  archived: {
    title: "Archive document?",
    description: "The document will leave the active list. You can restore it later.",
    action: "Archive",
  },
  trashed: {
    title: "Move document to trash?",
    description: "The document can be restored from Trash until it is permanently deleted.",
    action: "Move to trash",
  },
};

interface DocumentLifecycleDialogProps {
  documentId: Id<"documents">;
  status: DocumentLifecycleStatus;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  beforeTransition?: () => Promise<boolean>;
  onReturnFocus?: () => void;
}

export const DocumentLifecycleDialog = ({
  documentId,
  status,
  open,
  onOpenChange,
  beforeTransition,
  onReturnFocus,
}: DocumentLifecycleDialogProps) => {
  const setLifecycleStatus = useMutation(api.documents.setLifecycleStatus);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const copy = lifecycleCopy[status];
  const updateStatus = async () => {
    if (isSaving) return;

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const canProceed = await beforeTransition?.();
      if (canProceed === false) {
        setErrorMessage("Save your pending changes before changing this document's state.");
        return;
      }
      await setLifecycleStatus({ id: documentId, status });
      onOpenChange(false);
    } catch (error) {
      logUnexpectedFailure("documents.lifecycle", error);
      setErrorMessage("Could not update the document. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSaving) onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus?.();
        }}
      >
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
          {errorMessage && (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage}
            </p>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={status === "trashed" ? "destructive" : "default"}
            disabled={isSaving}
            onClick={() => void updateStatus()}
          >
            {isSaving ? "Saving..." : copy.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
