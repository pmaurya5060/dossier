import { LoaderIcon } from "lucide-react";

interface FullscreenLoaderProps {
  label?: string;
}

export const FullscreenLoader = ({
  label,
}: FullscreenLoaderProps) => {
  return (
    <div role="status" className="min-h-screen flex flex-col items-center justify-center gap-2">
      <LoaderIcon aria-hidden="true" className="size-6 text-muted-foreground animate-spin" />
      {label && (
        <p className="text-sm text-muted-foreground">
          {label}
        </p>
      )}
    </div>
  );
};