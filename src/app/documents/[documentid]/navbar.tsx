"use client"

import { useRef, useState } from "react";
import Link from "next/link" 
import Image from "next/image"
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useEditorStore } from "@/store/use-editor-store";
import { logUnexpectedFailure } from "@/src/app/lib/error-logging";
import {
  canEditDocument,
  type DocumentAccessRole,
  type DocumentLifecycleStatus,
} from "@/src/app/lib/document-access";
import type { Id } from "@/convex/_generated/dataModel";
import { RenameDialog } from "@/src/components/rename-dialog";
import { DocumentLifecycleDialog } from "@/src/components/document-lifecycle-dialog";
import { RevisionHistoryDialog } from "./revision-history-dialog";
import { blankDocumentTemplate } from "@/src/constants/templates";
import {
  copySelectedText,
  createBlankDocument,
  createFormattingActions,
  cutSelectedText,
  pastePlainText,
} from "./menu-actions";
import {
    Menubar,
    MenubarContent,
    MenubarItem,
    MenubarMenu,
    MenubarSeparator,
    MenubarShortcut,
    MenubarSub,
    MenubarSubContent,
    MenubarSubTrigger,
    MenubarTrigger,
  } 
  from "@/src/components/ui/menubar"
import {
    Printer,
    ArchiveIcon,
    FileIcon,
    FileJsonIcon,
    FileTextIcon,
    FilePenIcon,
    FilePlusIcon,
    Trash2Icon,
    ImageIcon,
    TableIcon,
    LinkIcon,
    MessageSquarePlusIcon,
    PencilRulerIcon,
    Heading1Icon,
    Heading2Icon,
    Heading3Icon,
    TypeIcon,
    BoldIcon,
    ItalicIcon,
    UnderlineIcon,
    ListIcon,
    ListOrderedIcon,
    AlignLeftIcon,
    AlignCenterIcon,
    AlignRightIcon,
    AlignJustifyIcon,
    PaintbrushIcon,
    EraserIcon,
    HistoryIcon,
    RotateCcwIcon,
} from "lucide-react";

import { DocumentInput } from "./document-input"

interface NavbarProps {
  documentId: Id<"documents">;
  title: string;
  accessRole: DocumentAccessRole;
  lifecycleStatus: DocumentLifecycleStatus;
}

export const Navbar = ({
  documentId,
  title,
  accessRole,
  lifecycleStatus,
}: NavbarProps) => {
    const { editor, saveNow } = useEditorStore();
    const flushPendingChanges = async () => {
      await saveNow?.();
      return useEditorStore.getState().saveStatus === "Saved";
    };
    const router = useRouter();
    const canEdit = canEditDocument(accessRole) && lifecycleStatus === "active";
    const isOwner = accessRole === "owner";
    const create = useMutation(api.documents.create);
    const creationInFlight = useRef(false);
    const [documentTitle, setDocumentTitle] = useState(title);
    const [renameOpen, setRenameOpen] = useState(false);
    const [lifecycleTarget, setLifecycleTarget] =
      useState<DocumentLifecycleStatus | null>(null);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [creationError, setCreationError] = useState(false);
    const [failedCreationKey, setFailedCreationKey] = useState<string | null>(null);
    const [clipboardError, setClipboardError] = useState(false);
    const documentTitleButtonRef = useRef<HTMLButtonElement>(null);
    const {
      setHeading,
      setParagraph,
      toggleBulletList,
      toggleOrderedList,
      clearFormatting,
    } = createFormattingActions(editor);

    const onDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    };

    const onSaveJSON = () => {
    if (!editor) return;
    onDownload(
        new Blob([JSON.stringify(editor.getJSON(), null, 2)], {
        type: "application/json",
        }),
        "document.json"
    );
    };

    const onSaveDocument = () => {
      if (!editor || !saveNow) return;
      void saveNow();
    };

    const onSaveText = () => {
    if (!editor) return;
    onDownload(
        new Blob([editor.getText()], { type: "text/plain" }),
        "document.txt"
    );
    };
    const onUndo = () => editor?.chain().focus().undo().run();
    const onRedo = () => editor?.chain().focus().redo().run();
    const onPrint = () => window.print();

    const insertImage = () => {
    const url = prompt("Image URL");
    if (!url) return;
    editor?.chain().focus().setImage({ src: url }).run();
    };

    const insertLink = () => {
    const href = prompt("Enter URL");
    if (!href) return;
    editor?.chain().focus().extendMarkRange("link").setLink({ href }).run();
    };

    const insertTable = (rows:number, cols:number) => {
    editor?.chain().focus().insertTable({
        rows,
        cols,
        withHeaderRow: false,
    }).run();
    };

  const setAlign = (
    align: "left" | "center" | "right" | "justify"
  ) => {
    editor
      ?.chain()
      .focus()
      .setTextAlign(align)
      .run();
  };

  const toggleBold = () => {
    editor?.chain().focus().toggleBold().run();
  };

  const toggleItalic = () => {
    editor?.chain().focus().toggleItalic().run();
  };

  const toggleUnderline = () => {
    editor?.chain().focus().toggleUnderline().run();
  };

  const onCreateDocument = async (creationKey = crypto.randomUUID()) => {
    if (creationInFlight.current) return;
    creationInFlight.current = true;
    setIsCreating(true);
    setCreationError(false);
    setFailedCreationKey(null);

    let newDocumentId: string;
    try {
      newDocumentId = await createBlankDocument(create, creationKey);
    } catch (error) {
      logUnexpectedFailure("documents.create.blank", error);
      creationInFlight.current = false;
      setIsCreating(false);
      setCreationError(true);
      setFailedCreationKey(creationKey);
      return;
    }

    creationInFlight.current = false;
    setIsCreating(false);
    router.push(`/documents/${newDocumentId}`);
  };

  const onCopy = async () => {
    if (!editor || editor.state.selection.empty) return;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, "\n");
    if (!selectedText) return;
    try {
      await copySelectedText(
        selectedText,
        (text) => navigator.clipboard.writeText(text),
      );
      setClipboardError(false);
    } catch {
      setClipboardError(true);
    }
  };

  const onCut = async () => {
    if (!editor || editor.state.selection.empty) return;
    const selection = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(
      selection.from,
      selection.to,
      "\n",
    );
    if (!selectedText) return;
    try {
      await cutSelectedText(
        selectedText,
        (text) => navigator.clipboard.writeText(text),
        () => {
          if (editor.state.selection.eq(selection)) {
            editor.chain().focus().deleteSelection().run();
          }
        },
      );
      setClipboardError(false);
    } catch {
      setClipboardError(true);
    }
  };

  const onPaste = async () => {
    if (!editor) return;
    try {
      await pastePlainText(
        () => navigator.clipboard.readText(),
        (text) => editor.chain().focus().insertContent(text).run(),
      );
      setClipboardError(false);
    } catch {
      setClipboardError(true);
    }
  };

  return (
    <>
    <nav className="flex min-w-0 items-center justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
            <Link href="/" className="shrink-0">
                <Image src="/logo.svg" alt="Dossier home" width={36} height={36} className="size-8 sm:size-9" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
                {/*Document title*/}
                <DocumentInput
                    title={documentTitle}
                    onRename={canEdit ? () => setRenameOpen(true) : undefined}
                    buttonRef={documentTitleButtonRef}
                />
                {/*MenuBar*/}
                <div className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain touch-pan-x">
                    <Menubar className="w-max min-w-max border-none bg-transparent shadow-none h-auto p-0">
                        <MenubarMenu>
                            <MenubarTrigger className="text-sm font-normal py-0.5 px-2 rounded-sm hover:bg-muted h-auto">File</MenubarTrigger>
                            <MenubarContent className="max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto print:hidden">
                                <MenubarSub>
                                    <MenubarSubTrigger>
                                    <FileIcon className="size-4 mr-2" />
                                    Save
                                    </MenubarSubTrigger>

                                    <MenubarSubContent>
                                    <MenubarItem disabled={!canEdit} onClick={onSaveDocument}>
                                        <FileJsonIcon className="size-4 mr-2" />
                                        Save document
                                    </MenubarItem>
                                    <MenubarItem onClick={onSaveJSON}>
                                        <FileJsonIcon className="size-4 mr-2" />
                                        Download JSON
                                    </MenubarItem>
                                    <MenubarItem onClick={onSaveText}>
                                        <FileTextIcon className="size-4 mr-2" />
                                        Download text
                                    </MenubarItem>
                                    </MenubarSubContent>
                                </MenubarSub>

                                <MenubarItem
                                  disabled={isCreating}
                                  onSelect={() => void onCreateDocument()}
                                >
                                    <FilePlusIcon className="size-4 mr-2" />
                                    {isCreating ? "Creating document..." : blankDocumentTemplate.label}
                                </MenubarItem>

                                <MenubarSeparator />

                                {canEdit && <MenubarItem onSelect={() => setRenameOpen(true)}>
                                    <FilePenIcon className="size-4 mr-2" />
                                    Rename
                                </MenubarItem>}

                                {isOwner && lifecycleStatus === "active" && <MenubarItem onSelect={() => setLifecycleTarget("archived")}>
                                    <ArchiveIcon className="size-4 mr-2" />
                                    Archive
                                </MenubarItem>}

                                <MenubarItem onSelect={() => setHistoryOpen(true)}>
                                    <HistoryIcon className="size-4 mr-2" />
                                    Version history
                                </MenubarItem>

                                {isOwner && lifecycleStatus !== "active" && <MenubarItem onSelect={() => setLifecycleTarget("active")}>
                                    <RotateCcwIcon className="size-4 mr-2" />
                                    Restore
                                </MenubarItem>}

                                {isOwner && lifecycleStatus === "active" && <MenubarItem onSelect={() => setLifecycleTarget("trashed")}>
                                    <Trash2Icon className="size-4 mr-2" />
                                    Move to trash
                                </MenubarItem>}

                                <MenubarSeparator />

                                <MenubarItem onClick={onPrint}>
                                    <Printer className="size-4 mr-2"/>
                                    Print
                                    <MenubarShortcut>⌘P</MenubarShortcut>
                                </MenubarItem>
                            </MenubarContent>
                        </MenubarMenu>


                        <MenubarMenu>
                            <MenubarTrigger disabled={!canEdit} className="text-sm font-normal py-0.5 px-1.75 rounded-sm hover:bg-muted h-auto">
                            Edit</MenubarTrigger>
                            <MenubarContent className="max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto">
                                <MenubarItem disabled={!editor?.can().undo()} onClick={onUndo}>
                                    Undo
                                    <MenubarShortcut>⌘Z</MenubarShortcut>
                                </MenubarItem>

                                <MenubarItem disabled={!editor?.can().redo()} onClick={onRedo}>
                                    Redo
                                    <MenubarShortcut>⌘⇧Z</MenubarShortcut>
                                </MenubarItem>

                                <MenubarSeparator />

                                <MenubarItem
                                  disabled={!editor}
                                  onSelect={() => void onCut()}
                                >
                                    Cut as plain text
                                    <MenubarShortcut>⌘X</MenubarShortcut>
                                </MenubarItem>

                                <MenubarItem
                                  disabled={!editor}
                                  onSelect={() => void onCopy()}
                                >
                                    Copy as plain text
                                    <MenubarShortcut>⌘C</MenubarShortcut>
                                </MenubarItem>

                                <MenubarItem
                                  disabled={!editor}
                                  onSelect={() => void onPaste()}
                                >
                                    Paste plain text
                                    <MenubarShortcut>⌘V</MenubarShortcut>
                                </MenubarItem>
                            </MenubarContent>
                        </MenubarMenu>


                        <MenubarMenu>
                            <MenubarTrigger disabled={!canEdit} className="text-sm font-normal py-0.5 px-1.75 rounded-sm hover:bg-muted h-auto">
                            Insert</MenubarTrigger>
                            <MenubarContent className="max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto">
                                <MenubarItem onClick={insertImage}>
                                    <ImageIcon className="size-4 mr-2" />
                                    Image
                                </MenubarItem>
                                <MenubarSub>
                                    <MenubarSubTrigger>
                                        <TableIcon className="size-4 mr-2" />
                                        Table
                                    </MenubarSubTrigger>

                                    <MenubarSubContent>

                                        <MenubarItem onClick={() => insertTable(1,1)}>
                                            1 × 1
                                        </MenubarItem>

                                        <MenubarItem onClick={() => insertTable(2,2)}>
                                            2 × 2
                                        </MenubarItem>

                                        <MenubarItem onClick={() => insertTable(3,3)}>
                                            3 × 3
                                        </MenubarItem>

                                        <MenubarItem onClick={() => insertTable(4,4)}>
                                            4 × 4
                                        </MenubarItem>

                                    </MenubarSubContent>

                                </MenubarSub>
                                <MenubarItem onClick={insertLink}>
                                    <LinkIcon className="size-4 mr-2" />
                                    Link
                                </MenubarItem>
                                <MenubarItem disabled>
                                    <MessageSquarePlusIcon className="size-4 mr-2" />
                                    Comment (Coming soon)
                                </MenubarItem>
                                <MenubarItem disabled>
                                    <PencilRulerIcon className="size-4 mr-2" />
                                    Drawing (Coming soon)
                                </MenubarItem>
                            </MenubarContent>
                        </MenubarMenu>


                        <MenubarMenu>
                            <MenubarTrigger disabled={!canEdit} className="text-sm font-normal py-0.5 px-[7px] rounded-sm hover:bg-muted h-auto">
                                Format
                            </MenubarTrigger>

                            <MenubarContent className="max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto">

                                <MenubarSub>
                                <MenubarSubTrigger>
                                    <TypeIcon className="size-4 mr-2" />
                                    Text
                                </MenubarSubTrigger>

                                <MenubarSubContent>
                                    <MenubarItem onClick={toggleBold}>
                                    <BoldIcon className="size-4 mr-2" />
                                    Bold
                                    <MenubarShortcut>⌘B</MenubarShortcut>
                                    </MenubarItem>

                                    <MenubarItem onClick={toggleItalic}>
                                    <ItalicIcon className="size-4 mr-2" />
                                    Italic
                                    <MenubarShortcut>⌘I</MenubarShortcut>
                                    </MenubarItem>

                                    <MenubarItem onClick={toggleUnderline}>
                                    <UnderlineIcon className="size-4 mr-2" />
                                    Underline
                                    <MenubarShortcut>⌘U</MenubarShortcut>
                                    </MenubarItem>
                                </MenubarSubContent>
                                </MenubarSub>

                                <MenubarSub>
                                <MenubarSubTrigger>
                                    <Heading1Icon className="size-4 mr-2" />
                                    Paragraph styles
                                </MenubarSubTrigger>

                                <MenubarSubContent>
                                    <MenubarItem onSelect={setParagraph}>
                                    <TypeIcon className="size-4 mr-2" />
                                    Normal text
                                    </MenubarItem>

                                    <MenubarItem onSelect={() => setHeading(1)}>
                                    <Heading1Icon className="size-4 mr-2" />
                                    Heading 1
                                    </MenubarItem>

                                    <MenubarItem onSelect={() => setHeading(2)}>
                                    <Heading2Icon className="size-4 mr-2" />
                                    Heading 2
                                    </MenubarItem>

                                    <MenubarItem onSelect={() => setHeading(3)}>
                                    <Heading3Icon className="size-4 mr-2" />
                                    Heading 3
                                    </MenubarItem>
                                </MenubarSubContent>
                                </MenubarSub>

                                <MenubarSub>
                                <MenubarSubTrigger>
                                    <ListIcon className="size-4 mr-2" />
                                    Lists
                                </MenubarSubTrigger>

                                <MenubarSubContent>
                                    <MenubarItem onSelect={toggleBulletList}>
                                    <ListIcon className="size-4 mr-2" />
                                    Bulleted List
                                    </MenubarItem>

                                    <MenubarItem onSelect={toggleOrderedList}>
                                    <ListOrderedIcon className="size-4 mr-2" />
                                    Numbered List
                                    </MenubarItem>
                                </MenubarSubContent>
                                </MenubarSub>

                                <MenubarSub>
                                <MenubarSubTrigger>
                                    <AlignLeftIcon className="size-4 mr-2" />
                                    Align
                                </MenubarSubTrigger>

                                <MenubarSubContent>
                                    <MenubarItem onClick={() => setAlign("left")}>
                                    <AlignLeftIcon className="size-4 mr-2" />
                                    Left
                                    <MenubarShortcut>⌘⇧L</MenubarShortcut>
                                    </MenubarItem>

                                    <MenubarItem onClick={() => setAlign("center")}>
                                    <AlignCenterIcon className="size-4 mr-2" />
                                    Center
                                    <MenubarShortcut>⌘⇧E</MenubarShortcut>
                                    </MenubarItem>

                                    <MenubarItem onClick={() => setAlign("right")}>
                                    <AlignRightIcon className="size-4 mr-2" />
                                    Right
                                    <MenubarShortcut>⌘⇧R</MenubarShortcut>
                                    </MenubarItem>

                                    <MenubarItem onClick={() => setAlign("justify")}>
                                    <AlignJustifyIcon className="size-4 mr-2" />
                                    Justify
                                    <MenubarShortcut>⌘⇧J</MenubarShortcut>
                                    </MenubarItem>
                                </MenubarSubContent>
                                </MenubarSub>

                                <MenubarSeparator />

                                <MenubarItem disabled>
                                <PaintbrushIcon className="size-4 mr-2" />
                                Paint Format (Coming soon)
                                </MenubarItem>

                                <MenubarItem onSelect={clearFormatting}>
                                <EraserIcon className="size-4 mr-2" />
                                Clear Formatting
                                <MenubarShortcut>⌘\</MenubarShortcut>
                                </MenubarItem>

                            </MenubarContent>
                            </MenubarMenu>
                    </Menubar>
                </div>
            </div>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {isCreating && <span role="status">Creating document...</span>}
          {clipboardError && (
            <p role="alert" className="text-red-600">
              Clipboard access failed. You can use keyboard shortcuts instead.
            </p>
          )}
          {creationError && (
            <div role="alert" className="flex items-center gap-2 text-red-600">
              <span>Could not create the document.</span>
              <button
                type="button"
                disabled={isCreating || !failedCreationKey}
                onClick={() => {
                  if (failedCreationKey) void onCreateDocument(failedCreationKey);
                }}
                className="underline"
              >
                Retry
              </button>
            </div>
          )}
        </div>
    </nav>
    {canEdit && <RenameDialog
      documentId={documentId}
      initialTitle={documentTitle}
      open={renameOpen}
      onOpenChange={setRenameOpen}
      onSuccess={setDocumentTitle}
      onReturnFocus={() => documentTitleButtonRef.current?.focus()}
    />}
    {isOwner && lifecycleTarget && <DocumentLifecycleDialog
      documentId={documentId}
      status={lifecycleTarget}
      open={lifecycleTarget !== null}
      onOpenChange={(open) => {
        if (!open) setLifecycleTarget(null);
      }}
      beforeTransition={flushPendingChanges}
      onReturnFocus={() => documentTitleButtonRef.current?.focus()}
    />}
    <RevisionHistoryDialog
      documentId={documentId}
      open={historyOpen}
      onOpenChange={setHistoryOpen}
      canRestore={canEdit}
      beforeRestore={flushPendingChanges}
    />
    </>
  )
}