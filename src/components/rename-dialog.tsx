"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Id } from "../../convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { useMutation } from "convex/react";
import { useState } from "react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

interface RenameDialogProps {
  documentId: Id<"documents">;
  initialTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const RenameDialog = ({
  documentId,
  initialTitle,
  open,
  onOpenChange,
}: RenameDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <RenameDialogContent
          key={`open:${documentId}:${initialTitle}`}
          documentId={documentId}
          initialTitle={initialTitle}
          onOpenChange={onOpenChange}
        />
      ) : null}
    </Dialog>
  );
};

const RenameDialogContent = ({
  documentId,
  initialTitle,
  onOpenChange,
}: Omit<RenameDialogProps, "open">) => {
  const update = useMutation(api.documents.updateById);
  const [isUpdating, setIsUpdating] = useState(false);
  const [title, setTitle] = useState(initialTitle);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isUpdating) return;

    const newTitle = title.trim() || "Untitled";
    setIsUpdating(true);
    onOpenChange(false);

    update({ id: documentId, title: newTitle }).finally(() => {
      setIsUpdating(false);
    });
  };

  return (
    <DialogContent onCloseAutoFocus={(e) => e.preventDefault()}>
      <form onSubmit={onSubmit}>
        <DialogHeader>
          <DialogTitle>Rename document</DialogTitle>
          <DialogDescription>
            Enter a new name for this document
          </DialogDescription>
        </DialogHeader>
        <div className="my-4">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document name"
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={isUpdating}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isUpdating}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
};
