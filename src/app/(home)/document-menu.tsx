"use client";

import { useRef, useState } from "react";
import {
  ArchiveIcon,
  ExternalLinkIcon,
  FilePenIcon,
  MoreVertical,
  RotateCcwIcon,
  Share2Icon,
  TrashIcon,
} from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { DropdownMenu, DropdownMenuItem,DropdownMenuContent,DropdownMenuTrigger } from "@/src/components/ui/dropdown-menu";
import { RemoveDialog } from "@/src/components/remove-dialog";
import {RenameDialog} from "@/src/components/rename-dialog"
import { ShareDialog } from "@/src/components/share-dialog";
import { DocumentLifecycleDialog } from "@/src/components/document-lifecycle-dialog";
import type {
  DocumentAccessRole,
  DocumentLifecycleStatus,
} from "@/src/app/lib/document-access";

import { Id } from "@/convex/_generated/dataModel";

interface DocumentMenuProps{
    documentId:Id<"documents">;
    title:string;
    accessRole: DocumentAccessRole;
    lifecycleStatus: DocumentLifecycleStatus;
    onNewTab:(id:Id<"documents">)=>void;
};

export const DocumentMenu=({
    documentId,
    title,
    accessRole,
    lifecycleStatus,
    onNewTab}
    :DocumentMenuProps)=>{
    const [menuOpen, setMenuOpen] = useState(false);
    const [renameOpen, setRenameOpen] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [lifecycleTarget, setLifecycleTarget] = useState<DocumentLifecycleStatus | null>(null);
    const menuTriggerRef = useRef<HTMLButtonElement>(null);

    const returnFocus = () => {
        if (menuTriggerRef.current?.isConnected) {
            menuTriggerRef.current.focus();
            return;
        }
        document.getElementById("documents-heading")?.focus();
    };

    return(
        <>
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
            <DropdownMenuTrigger asChild>
                <Button
                    ref={menuTriggerRef}
                    variant="ghost"
                    size="icon"
                    className="rounded-full"
                    aria-label={`Actions for ${title}`}
                    onClick={(e) => e.stopPropagation()}
                >
                    <MoreVertical className="size-4"/>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
            >
                {accessRole !== "viewer" && lifecycleStatus === "active" && <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setRenameOpen(true);
                    }}
                >
                    <FilePenIcon/>
                    Rename
                </DropdownMenuItem>}
                {accessRole === "owner" && lifecycleStatus === "active" && <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setShareOpen(true);
                    }}
                >
                    <Share2Icon/>
                    Share
                </DropdownMenuItem>}
                {accessRole === "owner" && lifecycleStatus === "active" && <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setLifecycleTarget("archived");
                    }}
                >
                    <ArchiveIcon />
                    Archive
                </DropdownMenuItem>}
                {accessRole === "owner" && lifecycleStatus === "active" && <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setLifecycleTarget("trashed");
                    }}
                >
                    <TrashIcon/>
                    Move to trash
                </DropdownMenuItem>}
                {accessRole === "owner" && lifecycleStatus !== "active" && <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setLifecycleTarget("active");
                    }}
                >
                    <RotateCcwIcon />
                    Restore
                </DropdownMenuItem>}
                {accessRole === "owner" && lifecycleStatus === "archived" && <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setLifecycleTarget("trashed");
                    }}
                >
                    <TrashIcon />
                    Move to trash
                </DropdownMenuItem>}
                {accessRole === "owner" && lifecycleStatus === "trashed" && <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setDeleteOpen(true);
                    }}
                >
                    <TrashIcon />
                    Delete permanently
                </DropdownMenuItem>}
                <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={() => onNewTab(documentId)}
                >
                    <ExternalLinkIcon className="size-4 mr-2"/>
                    Open In New Tab
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
        {accessRole !== "viewer" && lifecycleStatus === "active" && <RenameDialog
            documentId={documentId}
            initialTitle={title}
            open={renameOpen}
            onOpenChange={setRenameOpen}
            onReturnFocus={returnFocus}
        />}
        {accessRole === "owner" && lifecycleStatus === "trashed" && <RemoveDialog
            documentId={documentId}
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            onReturnFocus={returnFocus}
        />}
        {accessRole === "owner" && lifecycleStatus === "active" && <ShareDialog
            documentId={documentId}
            open={shareOpen}
            onOpenChange={setShareOpen}
        />}
        {accessRole === "owner" && lifecycleTarget && <DocumentLifecycleDialog
            documentId={documentId}
            status={lifecycleTarget}
            open={lifecycleTarget !== null}
            onOpenChange={(open) => {
                if (!open) setLifecycleTarget(null);
            }}
            onReturnFocus={returnFocus}
        />}
        </>
    )
}