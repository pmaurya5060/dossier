import { TableCell,TableRow } from "@/src/components/ui/table"
import { SiGoogledocs } from "react-icons/si"
import { Doc } from "@/convex/_generated/dataModel"
import { Building2Icon, Circle, CircleIcon,MoreVertical } from "lucide-react";
import {format} from "date-fns";
import { Button } from "@/src/components/ui/button";
import { DocumentMenu } from "./document-menu";
import { useRouter } from "next/navigation";

interface DocumentRowProps {
  document: Doc<"documents">;
}

export const DocumentRow = ({
  document,
}: DocumentRowProps) => {
    const router=useRouter();

  return (
    <TableRow 
      onClick={()=>router.push(`/documents/${document._id}`)}
    className="cursor-pointer">
      <TableCell className="w-12.5">
        <SiGoogledocs className="size-6 fill-blue-500" />
      </TableCell>

      <TableCell className="font-medium md:w-[45%]">
        {document.title}
      </TableCell>

      <TableCell className="text-muted-foreground hidden md:flex items-center gap-2">
        {document.organizationId 
            ? <Building2Icon className="size-4" /> 
            : <CircleIcon className="size-4" />
        }
        {document.organizationId ? "Shared" : "Private"}
      </TableCell>
      <TableCell className="text-muted-foreground hidden md:table-cell">
        {format(new Date(document._creationTime), "MM/dd/yyyy")}
      </TableCell>
      <TableCell
        className="flex justify-end"
        onClick={(e) => e.stopPropagation()}
      >
        <DocumentMenu
            documentId={document._id}
            title={document.title}
            onNewTab={()=>window.open(`/documents/${document._id}`,"_blank")}
        />
      </TableCell>
    </TableRow>
  );
};