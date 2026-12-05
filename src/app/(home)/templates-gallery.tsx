"use client";

import { api } from "@/convex/_generated/api";
import {cn} from "@/src/app/lib/utils";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/src/components/ui/carousel";
import {templates} from "@/src/constants/templates";
import type { DocumentTemplate } from "@/src/constants/templates";
import { logUnexpectedFailure } from "@/src/app/lib/error-logging";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";


export const TemplatesGallery = () => {
  const router = useRouter();
  const create = useMutation(api.documents.create);
  const creationInFlight = useRef(false);
  const [isCreating,setIsCreating] = useState(false);
  const [creationError, setCreationError] = useState(false);
  const [failedSelection, setFailedSelection] = useState<{
    template: DocumentTemplate;
    creationKey: string;
  } | null>(null);

  const onTemplateClick = async (
    template: DocumentTemplate,
    creationKey = crypto.randomUUID(),
  ) => {
    if (creationInFlight.current) return;
    creationInFlight.current = true;
    setIsCreating(true);
    setCreationError(false);
    setFailedSelection(null);

    let documentId: string;
    try {
      documentId = await create({
        title: template.label,
        content: template.content,
        creationKey,
      });
    } catch (error) {
      logUnexpectedFailure("documents.create.template", error);
      creationInFlight.current = false;
      setIsCreating(false);
      setCreationError(true);
      setFailedSelection({ template, creationKey });
      return;
    }

    creationInFlight.current = false;
    setIsCreating(false);
    router.push(`/documents/${documentId}`);
  }

  return (
    <div className="bg-[#F1F3F4]">
      <div className="max-w-7xl mx-auto px-16 py-6 flex flex-col gap-y-4">
        <h3 id="document-templates-heading" className="font-medium">Start a new document</h3>
        {creationError && (
          <div role="alert" className="flex items-center gap-3 text-sm text-red-700">
            <span>Could not create the document. Your selection is ready to retry.</span>
            {failedSelection && (
              <button
                type="button"
                onClick={() =>
                  void onTemplateClick(
                    failedSelection.template,
                    failedSelection.creationKey,
                  )
                }
                disabled={isCreating}
                className="underline"
              >
                Retry
              </button>
            )}
          </div>
        )}
        <span role="status" className="sr-only">
          {isCreating ? "Creating document..." : ""}
        </span>
        <Carousel
          aria-label="Document templates"
          aria-labelledby="document-templates-heading"
          aria-busy={isCreating}
        >
          <CarouselContent className="-ml-4">
            {templates.map((template) => (
              <CarouselItem 
                key={template.id}
                aria-label={`${template.label} template`}
                className="basis-1/2 sm:basis-1/4 lg:basis-1/5 xl:basis-1/6 2xl:basis-[14.285714%] pl-4"
              >
                <div
                  className={cn(
                    "aspect-3/4 flex flex-col gap-y-2.5",
                    isCreating && "pointer-events-none opacity-50"
                  )}>
                    <button
                      type="button"
                      aria-label={`Create a ${template.label} document`}
                      disabled={isCreating}
                      onClick={() => void onTemplateClick(template)}
                      style={{
                        backgroundImage: `url(${template.imageUrl})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                        backgroundRepeat: "no-repeat",
                      }}
                      className="size-full hover:border-blue-500 rounded-sm border hover:bg-blue-50 transition flex flex-col items-center justify-center gap-y-4 bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    />
                    <p className="text-sm font-medium truncate">
                      {template.label}
                    </p>
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious />
          <CarouselNext />
        </Carousel>
      </div>
    </div>
  );
};