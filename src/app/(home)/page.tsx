"use client"

import { Component, type ReactNode } from "react"
import { usePaginatedQuery } from "convex/react"
import { Navbar } from "./navbar"
import { TemplatesGallery } from "./templates-gallery"
import { api } from "../../../convex/_generated/api"
import { DocumentsTable } from "./documents.table"
import { useSearchParam } from "@/src/hooks/use-search-param"
import { useDebouncedValue } from "@/src/hooks/use-debounced-value"

const Home = () => {
  const [searchParam] = useSearchParam("search");
  const searchTerm = useDebouncedValue(searchParam.trim(), 350).trim();

  return (
    <div className="flex flex-col min-h-screen">
      <div className="fixed top-0 left-0 right-0 z-10 h-16 bg-white p-4">
        <Navbar />
      </div>
      <div className="mt-16 p-4">
        <TemplatesGallery />
        <DocumentsErrorBoundary key={searchTerm}>
          <DocumentResults searchTerm={searchTerm || undefined} />
        </DocumentsErrorBoundary>
      </div>
    </div>
  )
}

const DocumentResults = ({ searchTerm }: { searchTerm?: string }) => {
  const { results, status, loadMore } = usePaginatedQuery(
    api.documents.get,
    { searchTerm },
    { initialNumItems: 5 },
  );

  return (
    <DocumentsTable
      documents={results}
      loadMore={loadMore}
      status={status}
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