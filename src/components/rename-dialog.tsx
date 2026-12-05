"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import type { Id } from "../../convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useMutation } from "convex/react";
import { useState } from "react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import {
  MAX_DOCUMENT_TITLE_LENGTH,
  saveDocumentTitle,
} from "@/src/app/lib/document-title";

interface RenameDialogProps {
  documentId: Id<"documents">;
  initialTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (title: string) => void;
  onReturnFocus?: () => void;
}

export const RenameDialog = ({
  documentId,
  initialTitle,
  open,
  onOpenChange,
  onSuccess,
  onReturnFocus,
}: RenameDialogProps) => {
  if (!open) return null;

  return (
    <RenameDialogContent
      key={`open:${documentId}`}
      documentId={documentId}
      initialTitle={initialTitle}
      onOpenChange={onOpenChange}
      onSuccess={onSuccess}
      onReturnFocus={onReturnFocus}
    />
  );
};

const RenameDialogContent = ({
  documentId,
  initialTitle,
  onOpenChange,
  onSuccess,
  onReturnFocus,
}: Omit<RenameDialogProps, "open">) => {
  const update = useMutation(api.documents.updateById);
  const [isUpdating, setIsUpdating] = useState(false);
  const [title, setTitle] = useState(initialTitle);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isUpdating) return;
    onOpenChange(nextOpen);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isUpdating) return;

    setIsUpdating(true);
    setErrorMessage(null);
    try {
      const result = await saveDocumentTitle(title, (newTitle) =>
        update({ id: documentId, title: newTitle }),
      );
      if (!result.valid) {
        setErrorMessage(result.error);
        return;
      }

      onSuccess?.(result.title);
      onOpenChange(false);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus?.();
        }}
      >
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Rename document</DialogTitle>
            <DialogDescription>
              Enter a new name for this document
            </DialogDescription>
          </DialogHeader>
          <div className="my-4">
            <label htmlFor="rename-document-title" className="sr-only">
              Document name
            </label>
            <Input
              id="rename-document-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document name"
              autoComplete="off"
              maxLength={MAX_DOCUMENT_TITLE_LENGTH}
              disabled={isUpdating}
              aria-invalid={errorMessage !== null}
              aria-describedby={errorMessage ? "rename-error" : undefined}
              autoFocus
            />
            {errorMessage && (
              <p id="rename-error" role="alert" className="mt-2 text-sm text-red-600">
                {errorMessage}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={isUpdating}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isUpdating}>
              {isUpdating ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
