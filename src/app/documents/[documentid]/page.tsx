import { DocumentPageClient } from "./document-page-client";

interface DocumentIdProps{
  params:Promise<{documentid:string}>;
}

const DocumentIdPage=async({params}:DocumentIdProps)=>{
  const {documentid}=await params;

  return <DocumentPageClient documentId={documentid} />;
}

export default DocumentIdPage;