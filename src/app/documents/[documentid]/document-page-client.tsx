"use client";

import { Component, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { FullscreenLoader } from "@/src/components/fullscreen-loader";
import { Editor } from "./editor";
import { Navbar } from "./navbar";
import { Toolbar } from "./toolbar";
import { logUnexpectedFailure } from "@/src/app/lib/error-logging";

interface DocumentPageClientProps {
  documentId: string;
}

interface QueryErrorBoundaryState {
  hasError: boolean;
}

class QueryErrorBoundary extends Component<
  { children: ReactNode },
  QueryErrorBoundaryState
> {
  state: QueryErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): QueryErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    logUnexpectedFailure("documents.load", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <DocumentMessage
          title="Unable to open document"
          message="The document ID may be invalid, or the document could not be loaded."
          onRetry={() => window.location.reload()}
        />
      );
    }

    return this.props.children;
  }
}

export const DocumentPageClient = ({
  documentId,
}: DocumentPageClientProps) => (
  <QueryErrorBoundary key={documentId}>
    <AuthorizedDocumentPage documentId={documentId} />
  </QueryErrorBoundary>
);

const AuthorizedDocumentPage = ({ documentId }: DocumentPageClientProps) => {
  const document = useQuery(api.documents.getById, {
    id: documentId as Id<"documents">,
  });

  if (document === undefined) {
    return <FullscreenLoader label="Loading document..." />;
  }

  if (document === null) {
    return (
      <DocumentMessage
        title="Document unavailable"
        message="This document does not exist or you do not have permission to access it."
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f1f3f4]">
      <div className={`fixed top-0 left-0 right-0 z-10 flex flex-col gap-y-1 bg-[#FAFBFD] px-2 py-1 sm:px-4 sm:py-2 print:hidden ${document.accessRole === "viewer" || document.lifecycleStatus === "archived" || document.lifecycleStatus === "trashed" ? "h-16" : "h-36 xl:h-28 xl:gap-y-1 xl:py-1"}`}>
        <Navbar
          key={`${documentId}:${document.title}`}
          documentId={documentId as Id<"documents">}
          title={document.title}
          accessRole={document.accessRole}
          lifecycleStatus={document.lifecycleStatus ?? "active"}
        />
        {document.accessRole !== "viewer" &&
          (document.lifecycleStatus === undefined ||
            document.lifecycleStatus === "active") && (
            <Toolbar documentId={documentId} />
          )}
      </div>

      <div className={document.accessRole === "viewer" || document.lifecycleStatus === "archived" || document.lifecycleStatus === "trashed" ? "pt-16 print:py-0" : "pt-36 xl:py-28.5 print:py-0"}>
        <Editor
          key={documentId}
          documentId={documentId}
          initialContent={document.content}
          accessRole={document.accessRole}
          readOnly={
            document.lifecycleStatus === "archived" ||
            document.lifecycleStatus === "trashed"
          }
        />
      </div>
    </div>
  );
};

const DocumentMessage = ({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) => (
  <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
    <h1 className="text-xl font-semibold">{title}</h1>
    <p role={onRetry ? "alert" : "status"} className="text-sm text-muted-foreground">
      {message}
    </p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="text-sm text-blue-600 underline">
        Retry
      </button>
    )}
    <Link href="/" className="text-sm text-blue-600 underline">
      Return to documents
    </Link>
  </main>
);
