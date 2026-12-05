"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { logUnexpectedFailure } from "@/src/app/lib/error-logging";
import type { TeamShareRole } from "@/src/app/lib/document-access";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";

interface ShareDialogProps {
  documentId: Id<"documents">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ShareDialog = ({
  documentId,
  open,
  onOpenChange,
}: ShareDialogProps) => {
  const share = useQuery(
    api.documents.getTeamShare,
    open ? { id: documentId } : "skip",
  );
  const setTeamShare = useMutation(api.documents.setTeamShare);
  const [roleOverride, setRoleOverride] = useState<TeamShareRole | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const selectedRole = roleOverride ?? share?.role ?? "viewer";

  const updateShare = async (nextRole: TeamShareRole | null) => {
    if (isSaving) return;

    setIsSaving(true);
    setErrorMessage(null);
    try {
      await setTeamShare({ id: documentId, role: nextRole });
      onOpenChange(false);
    } catch (error) {
      logUnexpectedFailure("documents.share", error);
      setErrorMessage("Could not update sharing. Please try again.");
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share with an organization</DialogTitle>
          <DialogDescription>
            Organization membership is verified by Clerk. The selected role
            applies to all members of the active organization.
          </DialogDescription>
        </DialogHeader>
        {share === undefined ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading sharing settings...
          </p>
        ) : share.sharedElsewhere ? (
          <p className="text-sm text-muted-foreground">
            This document is shared with another organization. Stop sharing
            before selecting a different organization.
          </p>
        ) : !share.hasActiveOrganization ? (
          <p className="text-sm text-muted-foreground">
            Select an organization using the organization switcher before
            sharing.
          </p>
        ) : (
          <label className="flex items-center justify-between gap-4 text-sm">
            Organization access
            <select
              aria-label="Organization access role"
              value={selectedRole}
              onChange={(event) => {
                if (
                  event.target.value === "editor" ||
                  event.target.value === "viewer"
                ) {
                  setRoleOverride(event.target.value);
                }
              }}
              disabled={isSaving}
              className="rounded-md border bg-white px-2 py-1 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <option value="viewer">Viewer — can view</option>
              <option value="editor">Editor — can edit</option>
            </select>
          </label>
        )}
        {errorMessage && (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        )}
        <DialogFooter>
          {share && (share.role || share.sharedElsewhere) && (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={() => void updateShare(null)}
            >
              Stop sharing
            </Button>
          )}
          {share?.hasActiveOrganization && !share.sharedElsewhere && (
            <Button
              type="button"
              disabled={isSaving}
              onClick={() => void updateShare(selectedRole)}
            >
              {isSaving
                ? "Saving..."
                : share.role
                  ? "Update access"
                  : "Share"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
