"use client"

import { Component, type ReactNode } from "react"
import { useQuery } from "convex/react"
import { useState } from "react"
import { Navbar } from "./navbar"
import { TemplatesGallery } from "./templates-gallery"
import { api } from "../../../convex/_generated/api"
import { DocumentsTable, type DocumentSort } from "./documents.table"
import type { AccessibleDocument } from "@/src/app/lib/document-access"
import { useSearchParam } from "@/src/hooks/use-search-param"
import { useDebouncedValue } from "@/src/hooks/use-debounced-value"
import { logUnexpectedFailure } from "@/src/app/lib/error-logging"
import type { DocumentLifecycleStatus } from "@/src/app/lib/document-access";

const Home = () => {
  const [searchParam] = useSearchParam("search");
  const searchTerm = useDebouncedValue(searchParam.trim(), 350).trim();
  const [sort, setSort] = useState<DocumentSort>("modified-desc");
  const [lifecycle, setLifecycle] =
    useState<DocumentLifecycleStatus>("active");

  return (
    <div className="flex flex-col min-h-screen">
      <div className="fixed top-0 left-0 right-0 z-10 h-16 bg-white p-4">
        <Navbar />
      </div>
      <div className="mt-16 p-4">
        <TemplatesGallery />
        <DocumentsErrorBoundary key={`${searchTerm}:${sort}:${lifecycle}`}>
          <DocumentResults
            searchTerm={searchTerm || undefined}
            sort={sort}
            onSortChange={setSort}
            lifecycle={lifecycle}
            onLifecycleChange={setLifecycle}
          />
        </DocumentsErrorBoundary>
      </div>
    </div>
  )
}

const DocumentResults = ({
  searchTerm,
  sort,
  onSortChange,
  lifecycle,
  onLifecycleChange,
}: {
  searchTerm?: string;
  sort: DocumentSort;
  onSortChange: (sort: DocumentSort) => void;
  lifecycle: DocumentLifecycleStatus;
  onLifecycleChange: (status: DocumentLifecycleStatus) => void;
}) => {
  const [cursor, setCursor] = useState<string | undefined>();
  const [loadedDocuments, setLoadedDocuments] = useState<AccessibleDocument[]>([]);
  const page = useQuery(api.documents.getSorted, {
    searchTerm,
    sort,
    lifecycle,
    cursor,
  });
  const documents =
    cursor === undefined
      ? page?.page ?? []
      : Array.from(
          new Map(
            [...loadedDocuments, ...(page?.page ?? [])].map((document) => [
              document._id,
              document,
            ]),
          ).values(),
        );

  const loadMore = () => {
    if (page?.continueCursor) {
      setLoadedDocuments(documents);
      setCursor(page.continueCursor);
    }
  };

  return (
    <DocumentsTable
      documents={documents}
      searchTerm={searchTerm}
      sort={sort}
      onSortChange={onSortChange}
      lifecycle={lifecycle}
      onLifecycleChange={onLifecycleChange}
      isLoading={page === undefined && cursor === undefined}
      isLoadingMore={page === undefined && cursor !== undefined}
      hasMore={page !== undefined && !page.isDone}
      loadMore={loadMore}
    />
  );
};

interface DocumentsErrorBoundaryState {
  hasError: boolean;
}

class DocumentsErrorBoundary extends Component<
  { children: ReactNode },
  DocumentsErrorBoundaryState
> {
  state: DocumentsErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): DocumentsErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    logUnexpectedFailure("documents.list", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto flex max-w-screen-xl items-center gap-3 px-16 py-6 text-sm text-red-600"
        >
          <span>Unable to load documents. Try again or clear the search.</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="underline"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default Home