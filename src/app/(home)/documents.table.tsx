import { Button } from "@/src/components/ui/button";
import type { AccessibleDocument } from "@/src/app/lib/document-access";
import type { DocumentLifecycleStatus } from "@/src/app/lib/document-access";

export type DocumentSort =
  | "title-asc"
  | "title-desc"
  | "modified-desc"
  | "modified-asc";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table"
import { LoaderIcon } from "lucide-react";
import { DocumentRow } from "./document-row";



interface DocumentsTableProps {
  documents: AccessibleDocument[];
  searchTerm?: string;
  sort: DocumentSort;
  onSortChange: (sort: DocumentSort) => void;
  lifecycle: DocumentLifecycleStatus;
  onLifecycleChange: (status: DocumentLifecycleStatus) => void;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => void;
}

export const DocumentsTable=({
  documents,
  searchTerm,
  sort,
  onSortChange,
  lifecycle,
  onLifecycleChange,
  isLoading,
  isLoadingMore,
  hasMore,
  loadMore,
}:DocumentsTableProps)=>{
    const heading =
      lifecycle === "archived"
        ? "Archived documents"
        : lifecycle === "trashed"
          ? "Trash"
          : "Your documents";
    const emptyMessage =
      lifecycle === "archived"
        ? "No archived documents."
        : lifecycle === "trashed"
          ? "Trash is empty."
          : "No active documents yet.";

    return (
           <div className="max-w-screen-xl mx-auto px-16 py-6 flex flex-col gap-5">
               <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 id="documents-heading" tabIndex={-1} className="text-lg font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2">{heading}</h2>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    Show
                    <select
                      aria-label="Document lifecycle state"
                      value={lifecycle}
                      onChange={(event) => {
                        if (
                          event.target.value === "active" ||
                          event.target.value === "archived" ||
                          event.target.value === "trashed"
                        ) {
                          onLifecycleChange(event.target.value);
                        }
                      }}
                      className="rounded-md border bg-white px-2 py-1 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    >
                      <option value="active">Active</option>
                      <option value="archived">Archived</option>
                      <option value="trashed">Trash</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    Sort by
                    <select
                      aria-label="Sort documents"
                      value={sort}
                      onChange={(event) => {
                        const nextSort = event.target.value;
                        if (
                          nextSort === "title-asc" ||
                          nextSort === "title-desc" ||
                          nextSort === "modified-desc" ||
                          nextSort === "modified-asc"
                        ) {
                          onSortChange(nextSort);
                        }
                      }}
                      className="rounded-md border bg-white px-2 py-1 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    >
                      <option value="modified-desc">Last modified (newest)</option>
                      <option value="modified-asc">Last modified (oldest)</option>
                      <option value="title-asc">Title (A–Z)</option>
                      <option value="title-desc">Title (Z–A)</option>
                    </select>
                  </label>
                </div>
               </div>
               {isLoading ? (
            <div role="status" className="flex justify-center items-center gap-2 h-24 text-sm text-muted-foreground">
                <LoaderIcon aria-hidden="true" className="animate-spin size-5" />
                <span>Loading documents...</span>
            </div>
            ) : (
            <Table>
                <TableHeader>
                <TableRow className="hover:bg-transparent border-none">
                    <TableHead>Title</TableHead>
                    <TableHead><span className="sr-only">Document actions</span></TableHead>
                    <TableHead className="hidden md:table-cell">Status</TableHead>
                    <TableHead className="hidden md:table-cell">Created at</TableHead>
                </TableRow>
                </TableHeader>
                {documents.length === 0 ? (
                    <TableBody>
                        <TableRow>
                            <TableCell colSpan={4} className="py-4 text-center text-muted-foreground">
                                {searchTerm
                                  ? "No documents match your search."
                                  : emptyMessage}
                            </TableCell>
                        </TableRow>
                    </TableBody>
                ) : (
                    <TableBody>
                        {documents.map((doc) => (
                            <DocumentRow key={doc._id} document={doc}/>
                        ))}
                    </TableBody>
                )}
            </Table>
            )}
            {documents.length > 0 && (
              <div className="flex items-center justify-center">
                {hasMore || isLoadingMore ? <Button
                    variant="ghost" 
                    size="sm" 
                    onClick={loadMore}
                    aria-busy={isLoadingMore}
                    aria-live="polite"
                    disabled={isLoadingMore}>
                        {isLoadingMore ? "Loading more..." : "Load more"}
                </Button> : (
                  <span role="status" className="text-sm text-muted-foreground">
                    End of list
                  </span>
                )}
              </div>
            )}
        </div>
    )
}