"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/src/components/ui/alert-dialog";
import { Id } from "../../convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useMutation } from "convex/react";
import { useState } from "react";
import { runMutationWithCallbacks } from "@/src/app/lib/run-mutation";

interface RemoveDialogProps {
  documentId: Id<"documents">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReturnFocus?: () => void;
}

export const RemoveDialog = ({
  documentId,
  open,
  onOpenChange,
  onReturnFocus,
}: RemoveDialogProps) => {
  const remove = useMutation(api.documents.removeById);
  const [isRemoving, setIsRemoving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isRemoving) return;
    onOpenChange(nextOpen);
  };

  const onRemove = async () => {
    if (isRemoving) return;

    setErrorMessage(null);
    await runMutationWithCallbacks(
      () => remove({ id: documentId }),
      {
        onPendingChange: setIsRemoving,
        onSuccess: () => onOpenChange(false),
        onFailure: () =>
          setErrorMessage("Could not delete the document. You can try again."),
      },
      "documents.delete",
    );
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus?.();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Permanently delete this document?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the document, its revision history, and its images.
            This action cannot be undone.
          </AlertDialogDescription>
          {errorMessage && (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage}
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={isRemoving}
            onClick={(event) => {
              event.preventDefault();
              void onRemove();
            }}
          >
            {isRemoving ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
