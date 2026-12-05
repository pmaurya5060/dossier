"use client";

import { useRef, useState } from "react";
import { MoreVertical,ExternalLinkIcon,TrashIcon,FilePenIcon } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { DropdownMenu, DropdownMenuItem,DropdownMenuContent,DropdownMenuTrigger } from "@/src/components/ui/dropdown-menu";
import { RemoveDialog } from "@/src/components/remove-dialog";
import {RenameDialog} from "@/src/components/rename-dialog"

import { Id } from "@/convex/_generated/dataModel";

interface DocumentMenuProps{
    documentId:Id<"documents">;
    title:string;
    onNewTab:(id:Id<"documents">)=>void;
};

export const DocumentMenu=({
    documentId,
    title,
    onNewTab}
    :DocumentMenuProps)=>{
    const [menuOpen, setMenuOpen] = useState(false);
    const [renameOpen, setRenameOpen] = useState(false);
    const [removeOpen, setRemoveOpen] = useState(false);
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
                <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setRenameOpen(true);
                    }}
                >
                    <FilePenIcon/>
                    Rename
                </DropdownMenuItem>
                <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                        setRemoveOpen(true);
                    }}
                >
                    <TrashIcon/>
                    Remove
                </DropdownMenuItem>
                <DropdownMenuItem
                    onPointerDown={(e) => e.preventDefault()}
                    onSelect={() => onNewTab(documentId)}
                >
                    <ExternalLinkIcon className="size-4 mr-2"/>
                    Open In New Tab
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
        <RenameDialog
            documentId={documentId}
            initialTitle={title}
            open={renameOpen}
            onOpenChange={setRenameOpen}
            onReturnFocus={returnFocus}
        />
        <RemoveDialog
            documentId={documentId}
            open={removeOpen}
            onOpenChange={setRemoveOpen}
            onReturnFocus={returnFocus}
        />
        </>
    )
}