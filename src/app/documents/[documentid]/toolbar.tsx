"use client";

import { AlignCenter, AlignJustify, AlignLeft, AlignRight, BoldIcon, ChevronDownIcon, HighlighterIcon, ImageIcon, Italic, Link2, List, ListCollapseIcon, ListIcon, ListOrdered, ListTodo, LucideIcon, MinusIcon, PlusIcon, Printer, Redo2Icon, RemoveFormattingIcon, SpellCheckIcon, Underline, Undo2Icon, UploadIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import {useEditorStore} from '@/store/use-editor-store';
import { Separator } from "../../../components/ui/separator"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/src/components/ui/dropdown-menu";
import {Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { Button} from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input"
import {type Level} from "@tiptap/extension-heading";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
    getConvexSiteUrl,
    validateImageFile,
} from "@/src/app/lib/image-storage";
import {
    createCorrelationId,
    logUnexpectedFailure,
} from "@/src/app/lib/error-logging";

const toolbarFocusRingClass =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2";

interface ImageButtonProps {
    documentId: string;
}


//LineHeghtBUtton
const LineHeightButton=()=>{
    const {editor} =useEditorStore();

    const lineHeights=[
        {label:"Default",value:"normal"},
        {label:"single",value:"1"},
        {label:"1.15",value:"1.15"},
        {label:"1.5",value:"1.5"},
        {label:"Double",value:"2"},
    ];

    return(
        <DropdownMenu>
        <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Line spacing" className={cn("h-7 min-w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <ListCollapseIcon className="size-4"/>
            </button>

        </DropdownMenuTrigger>
        <DropdownMenuContent className="p-1 flex flex-col gap-y-1">
            <DropdownMenuRadioGroup
              aria-label="Line spacing"
              value={
                (editor?.isActive("heading")
                  ? editor.getAttributes("heading").lineHeight
                  : editor?.getAttributes("paragraph").lineHeight) || "normal"
              }
              onValueChange={(value) => editor?.chain().focus().setLineHeight(value).run()}
            >
              {lineHeights.map(({label,value})=>
                    <DropdownMenuRadioItem key={value} value={value}>
                        <span className="text-sm">{label}</span>
                    </DropdownMenuRadioItem>

            ) }
            </DropdownMenuRadioGroup>
        </DropdownMenuContent>
        </DropdownMenu>
    )
}

//Fons Size button
const FontSizeButton=()=>{
    const {editor} =useEditorStore();

    const currentFontSize=editor?.getAttributes("textStyle").fontSize?editor?.getAttributes("textStyle").fontSize.replace("px",""):"16";

    const [fontSize,setFontSize]=useState(currentFontSize);
    const [inputValue,setInputValue]=useState(fontSize);
    const [isEditing,setIsEditing]=useState(false);

    const updateFontSize=(newSize:string)=>{
        const size=parseInt(newSize);
        if(!isNaN(size) && size>0){
            editor?.chain().focus().setFontSize(`${size}px`).run();
            setFontSize(newSize);
            setInputValue(newSize);
            setIsEditing(false);
        }
    };

    const handleInputChange=(e:React.ChangeEvent<HTMLInputElement>)=>{
        setInputValue(e.target.value);
    };

    const handleInputBlur=()=>{
        const size = parseInt(inputValue);
        if(!isNaN(size) && size>0){
            updateFontSize(inputValue);
        }else{
            setInputValue(fontSize);
            setIsEditing(false);
        }
    };

    const handleKeyDown =(e:React.KeyboardEvent<HTMLInputElement>)=>{
        if(e.key==="Enter"){
            e.preventDefault();
            updateFontSize(inputValue);
            editor?.commands.focus();
        }
    };
    
    const increment=()=>{
        const newSize=parseInt(fontSize)+1;
        updateFontSize(newSize.toString());
    }
    const decrement=()=>{
        const newSize=parseInt(fontSize)-1;
        updateFontSize(newSize.toString());
    }

    return(
        <div className="flex items-center gap-x-0.5">
            <button 
                type="button"
                aria-label="Decrease font size"
                onClick={decrement}

                className={cn("h-7 w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <MinusIcon className="size-4"/>
            </button>
            {isEditing?(
                <input
                    type="text"
                    aria-label="Font size"
                    value={inputValue}
                    onChange={handleInputChange}
                    onBlur={handleInputBlur}
                    onKeyDown={handleKeyDown}
                    autoFocus

                    className={cn("h-7 w-10 border border-neutral-400 rounded-sm bg-transparent text-sm text-center", toolbarFocusRingClass)}
                />
            ):(
                <button 
                    type="button"
                    aria-label="Edit font size"
                    onClick={()=>{
                        setIsEditing(true);
                        setFontSize(currentFontSize);
                    }}
                    className={cn("h-7 w-10 border border-neutral-400 rounded-sm hover:bg-neutral-200/80 text-sm text-center", toolbarFocusRingClass)}
                >
                    {currentFontSize}
                </button>
            )}
            <button 
                type="button"
                aria-label="Increase font size"
                onClick={increment}

                className={cn("h-7 w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <PlusIcon className="size-4"/>
            </button>
        </div>
    )
}

//List Button
const ListButton=()=>{
    const {editor} =useEditorStore();

    const Lists=[
        {
            label: "Bulleted list",
            icon: List,
            onClick: () => editor?.chain().focus().toggleBulletList().run(),
            isActive:()=>editor?.isActive("bulletList") || false,
        },
        {
            label: "Numbered list",
            icon: ListOrdered,
            onClick: () =>editor?.chain().focus().toggleOrderedList().run(),
            isActive:()=>editor?.isActive("orderedList") || false,
        },        
    ]

    return(
        <DropdownMenu>
        <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Lists" className={cn("h-7 min-w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <ListIcon className="size-4"/>
            </button>

        </DropdownMenuTrigger>
        <DropdownMenuContent className="p-1 flex flex-col gap-y-1">
              {Lists.map(({label,icon:Icon,onClick,isActive})=>
                    <DropdownMenuCheckboxItem
                    key={label}
                    checked={isActive()}
                    onCheckedChange={onClick}
                    >
                        <Icon className="size-4"/>
                        <span className="text-sm">{label}</span>
                    </DropdownMenuCheckboxItem>

            ) }
        </DropdownMenuContent>
        </DropdownMenu>
    )
}


//Allign button
const AlignButton=()=>{
    const {editor} =useEditorStore();

    const alignments=[
        {
                label: "Left",
                value:"left",
                icon: AlignLeft,
                // onClick: () => editor?.chain().focus().setTextAlign("left").run(),
            },
            {
                label: "Center",
                value:"center",
                icon: AlignCenter,
                // onClick: () => editor?.chain().focus().setTextAlign("center").run(),
            },
            {
                label: "Right",
                value:"right",
                icon: AlignRight,
                // onClick: () => editor?.chain().focus().setTextAlign("right").run(),
            },
            {
                label: "Justify",
                value:"justify",
                icon: AlignJustify,
                // ,
            },
    ]

    return(
        <DropdownMenu>
        <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Text alignment" className={cn("h-7 min-w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <AlignLeft className="size-4"/>
            </button>

        </DropdownMenuTrigger>
        <DropdownMenuContent className="p-1 flex flex-col gap-y-1">
            <DropdownMenuRadioGroup
              aria-label="Text alignment"
              value={alignments.find(({value})=>editor?.isActive({textAlign:value}))?.value || "left"}
              onValueChange={(value) => editor?.chain().focus().setTextAlign(value).run()}
            >
              {alignments.map(({label,value,icon:Icon})=>
                    <DropdownMenuRadioItem key={value} value={value}>
                        <Icon className="size-4"/>
                        <span className="text-sm">{label}</span>
                    </DropdownMenuRadioItem>

            ) }
            </DropdownMenuRadioGroup>
        </DropdownMenuContent>
        </DropdownMenu>
    )
}


//Image button
const ImageButton=({documentId}:ImageButtonProps)=>{
    const {editor}=useEditorStore();
    const {getToken}=useAuth();
    const [isDiaLogOpen,setIsDiaLogOpen]=useState(false);
    const [imageUrl,setImageUrl] =useState(editor?.getAttributes("image").src || "");
    const [uploadStatus,setUploadStatus]=useState("");
    const [uploadError,setUploadError]=useState("");
    const [uploadProgress,setUploadProgress]=useState<number | null>(null);
    const fileInputRef=useRef<HTMLInputElement>(null);
    const imageTriggerRef=useRef<HTMLButtonElement>(null);
    const uploadRequestRef=useRef<XMLHttpRequest | null>(null);

    useEffect(() => () => uploadRequestRef.current?.abort(), []);

    const handleFileUpload=async(file:File)=>{
        const validationError=validateImageFile(file);
        if(validationError){
            setUploadStatus("");
            setUploadError(validationError);
            return;
        }
        if(!editor){
            setUploadStatus("");
            setUploadError("The editor is not ready. Try again.");
            return;
        }

        setUploadError("");
        setUploadStatus("Uploading image…");
        setUploadProgress(null);
        const correlationId = createCorrelationId();
        let uploaded = false;
        try{
            const token=await getToken({template:"convex"});
            if(!token) throw new Error("Sign in again before uploading.");
            const siteUrl=getConvexSiteUrl(
                process.env.NEXT_PUBLIC_CONVEX_URL,
                process.env.NEXT_PUBLIC_CONVEX_SITE_URL,
            );
            const assetId=await new Promise<string>((resolve,reject)=>{
                const request=new XMLHttpRequest();
                uploadRequestRef.current=request;
                request.open("POST",`${siteUrl}/images/upload`);
                request.setRequestHeader("Authorization",`Bearer ${token}`);
                request.setRequestHeader("Content-Type",file.type);
                request.setRequestHeader("X-Document-Id",documentId);
                request.setRequestHeader("X-Request-Id",correlationId);
                request.upload.onprogress=(event)=>{
                    if(event.lengthComputable){
                        setUploadProgress(Math.round((event.loaded/event.total)*100));
                    }
                };
                request.onerror=()=>reject(new Error("Upload failed. Check your connection and retry."));
                request.onabort=()=>reject(new DOMException("Upload cancelled.","AbortError"));
                request.onload=()=>{
                    let result:unknown;
                    try{
                        result=JSON.parse(request.responseText);
                    }catch{
                        reject(new Error("Upload failed. Please retry."));
                        return;
                    }
                    if(request.status===201&&typeof result==="object"&&result!==null&&
                        "assetId" in result&&typeof result.assetId==="string"){
                        resolve(result.assetId);
                    }else{
                        const message=typeof result==="object"&&result!==null&&
                            "error" in result&&typeof result.error==="string"
                            ? result.error
                            : "Upload failed. Please retry.";
                        reject(new Error(message));
                    }
                };
                request.send(file);
            });
            uploaded = true;
            const inserted=editor.chain().focus().insertContent({
                type:"image",
                attrs:{
                    src:`/api/images/${assetId}`,
                    assetId,
                },
            }).run();
            if(!inserted){
                throw new Error("Image uploaded but could not be inserted. Try again.");
            }
            setUploadProgress(100);
            setUploadStatus("Image uploaded and inserted.");
        }catch(error){
            if (!(error instanceof DOMException && error.name === "AbortError")) {
                logUnexpectedFailure(
                    uploaded ? "images.insert" : "images.upload",
                    error,
                    correlationId,
                );
            }
            setUploadStatus("");
            setUploadError(
                error instanceof Error ? error.message : "Upload failed. Please retry.",
            );
        }finally{
            uploadRequestRef.current=null;
        }
    };

    const onChange=(href:string)=>{
        editor?.chain().focus().setImage({src: href}).run();
        setImageUrl(href);
    }
    const handleImageUrlSubmit=()=>{
        const url = imageUrl.trim();
        if(url){
            onChange(url);
            setImageUrl("");
            setIsDiaLogOpen(false);
        }
    };

    return(
        <>
        <DropdownMenu onOpenChange={(open)=>{
            if(open){
                setImageUrl(editor?.getAttributes("image").src || "")
            }
        }}>
        <DropdownMenuTrigger asChild>
            <button ref={imageTriggerRef} type="button" aria-label="Insert image" className={cn("h-7 min-w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <ImageIcon className="size-4"/>
            </button>

        </DropdownMenuTrigger>
        <DropdownMenuContent className="">
              <DropdownMenuItem
                onSelect={(event)=>{
                    event.preventDefault();
                    fileInputRef.current?.click();
                }}
              >
                <UploadIcon className="size-4 mr-2"/>
                Upload image
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>setIsDiaLogOpen(true)}>
                <Link2 className="size-4 mr-2"/>
                Insert image from URL
              </DropdownMenuItem>
        </DropdownMenuContent>
        </DropdownMenu>

        <input
            ref={fileInputRef}
            className="hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-label="Choose an image to upload"
            onChange={(event)=>{
                const file=event.currentTarget.files?.[0];
                event.currentTarget.value="";
                if(file) void handleFileUpload(file);
            }}
        />
        {(uploadStatus||uploadError)&&(
            <div className="flex items-center gap-2 text-xs" aria-live="polite">
                {uploadStatus&&<span role="status">
                    {uploadProgress===null
                        ? uploadStatus
                        : `Uploading image (${uploadProgress}%)…`}
                </span>}
                {uploadError&&<span role="alert" className="text-red-600">{uploadError}</span>}
                {uploadStatus.startsWith("Uploading")&&(
                    <button
                        type="button"
                        className="underline"
                        onClick={()=>uploadRequestRef.current?.abort()}
                    >
                        Cancel
                    </button>
                )}
            </div>
        )}

        <Dialog open={isDiaLogOpen}  onOpenChange={setIsDiaLogOpen}>
              <DialogContent
                className="w-[calc(100vw-2rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto sm:w-full"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    imageTriggerRef.current?.focus();
                }}
              >
                <DialogHeader>
                    <DialogTitle>
                        Insert image URL
                    </DialogTitle>
                    <DialogDescription>
                      Paste a web address to insert an image.
                    </DialogDescription>
                </DialogHeader>
                <Input
                    autoFocus
                    aria-label="Image URL"
                    placeholder="Insert Image URL"
                    value={imageUrl}
                    onChange={(e)=>{setImageUrl(e.target.value)}}
                    onKeyDown={(e)=>{
                        if(e.key==="Enter"){
                            handleImageUrlSubmit();
                        }
                    }}
                >
                </Input>
              <DialogFooter>
                <Button
                  type="button"
                  disabled={!imageUrl.trim()}
                  onClick={handleImageUrlSubmit}
                >
                  Insert image
                </Button>
              </DialogFooter>
              </DialogContent>
        </Dialog>
        </>
    )

}


//link button
const LinkButton=()=>{
    const {editor}=useEditorStore();
    const [value,setValue] =useState(editor?.getAttributes("link").href || "");
    const [isOpen,setIsOpen]=useState(false);
    const triggerRef=useRef<HTMLButtonElement>(null);

    const onChange=(event:React.FormEvent<HTMLFormElement>)=>{
        event.preventDefault();
        const href=value.trim();
        if(!href) return;
        editor?.chain().focus().extendMarkRange("link").setLink({href}).run();
        setValue("");
        setIsOpen(false);
    }

    return(
        <>
        <button
          ref={triggerRef}
          type="button"
          aria-label="Insert link"
          className={cn("h-7 min-w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}
          onClick={()=>{
                setValue(editor?.getAttributes("link").href || "")
                setIsOpen(true);
          }}
        >
          <Link2 className="size-4"/>
        </button>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              triggerRef.current?.focus();
            }}
          >
            <form onSubmit={onChange}>
              <DialogHeader>
                <DialogTitle>Insert link</DialogTitle>
                <DialogDescription>Enter the web address for the selected text.</DialogDescription>
              </DialogHeader>
              <Input
                autoFocus
                className="my-4"
                aria-label="Link URL"
                placeholder="https://example.com"
                value={value}
                onChange={(e)=>setValue(e.target.value)}
              />
              <DialogFooter>
                <Button type="submit" disabled={!value.trim()}>
                  Apply
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        </>
    )

}


// highlighter dropdown
const HighlightColorButton=()=>{
    const {editor} =useEditorStore();
    const [isOpen,setIsOpen]=useState(false);
    const triggerRef=useRef<HTMLButtonElement>(null);
    const value=editor?.getAttributes('highlight').color || "#000000";

    const onChange=(nextColor:string)=>{
        editor?.chain().focus().setHighlight({ color: nextColor }).run();
    };

    return(
        <>
          <button ref={triggerRef} type="button" aria-label="Highlight color" className={cn("h-7 min-w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)} onClick={()=>setIsOpen(true)}>
            <HighlighterIcon className="size-4"/>
          </button>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogContent
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                triggerRef.current?.focus();
              }}
            >
              <DialogHeader>
                <DialogTitle>Highlight color</DialogTitle>
                <DialogDescription>Choose the highlight color for selected text.</DialogDescription>
              </DialogHeader>
              <input
                autoFocus
                type="color"
                aria-label="Highlight color"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className={cn("h-10 w-16 cursor-pointer rounded border border-neutral-300 bg-transparent", toolbarFocusRingClass)}
              />
              <DialogFooter>
                <Button type="button" onClick={()=>setIsOpen(false)}>Done</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
    )
}


//Text color dropdown
const TextColorButton=()=>{
    const {editor} =useEditorStore();
    const [isOpen,setIsOpen]=useState(false);
    const triggerRef=useRef<HTMLButtonElement>(null);
    const value=editor?.getAttributes("textStyle").color || "#000000";

    const onChange=(nextColor:string)=>{
        editor?.chain().focus().setColor(nextColor).run();
    };

    return(
        <>
            <button ref={triggerRef} type="button" aria-label="Text color" className={cn("h-7 min-w-7 shrink-0 flex flex-col items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)} onClick={()=>setIsOpen(true)}>
                <span className="text-xs">
                    A
                </span>
                <div className="h-0.5 w-full" style={{backgroundColor:value}}/>
            </button>
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <DialogContent
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  triggerRef.current?.focus();
                }}
              >
                <DialogHeader>
                  <DialogTitle>Text color</DialogTitle>
                  <DialogDescription>Choose the color for selected text.</DialogDescription>
                </DialogHeader>
                <input
                  autoFocus
                  type="color"
                  aria-label="Text color"
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  className={cn("h-10 w-16 cursor-pointer rounded border border-neutral-300 bg-transparent", toolbarFocusRingClass)}
                />
                <DialogFooter>
                  <Button type="button" onClick={()=>setIsOpen(false)}>Done</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
        </>
    )
}


// Heading dropdown
const HeadingLevelButton=()=>{
    const {editor}= useEditorStore();

    const Headings=[
        {label:"Normal Text" , value:0, fontSize:"16px"},
        {label:"Heading 1", value: 1, fontSize: "32px"}, 
        {label:"Heading 2", value: 2, fontSize: "24px"}, 
        {label:"Heading 3", value: 3, fontSize: "20px"}, 
        {label:"Heading 4", value: 4, fontSize: "18px"}, 
        {label:"Heading 5", value: 5, fontSize: "16px"}, 
    ]

    const getCurrentHeading=()=>{
        for(let level=1;level<=5;level++){
            if(editor?.isActive("heading",{level})){
                return `Heading ${level}`;
            }
        }
        return "Normal Text";
    }
    return(
        <DropdownMenu>
        <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Paragraph style" className={cn("h-7 min-w-7 shrink-0 flex items-center justify-center rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <span className="truncate">
                    {getCurrentHeading()}
                </span>
                <ChevronDownIcon className="ml-2 size-4 shrink-0"></ChevronDownIcon>
            </button>

        </DropdownMenuTrigger>
        <DropdownMenuContent className="p-1 flex flex-col gap-y-1">
            <DropdownMenuRadioGroup
              aria-label="Paragraph style"
              value={String(Headings.find(({value})=>value===0
                ? !editor?.isActive("heading")
                : editor?.isActive("heading",{level:value}))?.value ?? 0)}
              onValueChange={(selectedValue)=>{
                const value=Number(selectedValue);
                if(value===0){
                  editor?.chain().focus().setParagraph().run();
                }else{
                  editor?.chain().focus().setHeading({level:value as Level}).run();
                }
              }}
            >
              {Headings.map(({label,value,fontSize})=>(
                <DropdownMenuRadioItem key={value} value={String(value)} style={{fontSize}}>
                  {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>

        </DropdownMenuContent>
        </DropdownMenu>

    )
}


//Fonts dropdown
const FontFamilyButton = () => {
  const { editor } = useEditorStore();

  const fonts = [
    { label: 'Arial', value: 'Arial' },
    { label: 'Times New Roman', value: 'Times New Roman' },
    { label: 'Courier New', value: 'Courier New' },
    { label: 'Georgia', value: 'Georgia' },
    { label: 'Verdana', value: 'Verdana' },
  ];

  return(
    <DropdownMenu>
        <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Font family" className={cn("h-7 w-30 shrink-0 flex items-center justify-between rounded-sm hover:bg-neutral-200/80 px-1.5 overflow-hidden text-sm", toolbarFocusRingClass)}>
                <span className="truncate">
                    {editor?.getAttributes("textStyle").fontFamily || "Arial"}
                </span>
                <ChevronDownIcon className="ml-2 size-4 shrink-0"></ChevronDownIcon>
            </button>

        </DropdownMenuTrigger>
        <DropdownMenuContent className="p-1 flex flex-col gap-y-1">
            <DropdownMenuRadioGroup
              aria-label="Font family"
              value={editor?.getAttributes("textStyle").fontFamily || "Arial"}
              onValueChange={(value)=>editor?.chain().focus().setFontFamily(value).run()}
            >
              {fonts.map(({label,value})=>(
                <DropdownMenuRadioItem
                  key={value}
                  value={value}
                  style={{fontFamily:value}}
                >
                    <span className= "text-sm">{label}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
        </DropdownMenuContent>
    </DropdownMenu>
  )
};


interface ToolBarbuttonProps{
    label:string;
    onClick?:()=>void;
    isActive?:boolean;
    disabled?:boolean;
    toggle?:boolean;
    icon:LucideIcon;
}

const ToolBar=({
    label,
    onClick,
    isActive,
    disabled,
    toggle,
    icon:Icon,
}:ToolBarbuttonProps)=>{
    return(
        <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={toggle ? isActive : undefined}
        title={label}
        disabled={disabled}
        className={cn(
            "text-sm h-7 min-w-7 shrink-0 flex justify-center gap-1.5 rounded-sm hover:bg-neutral-200/80 disabled:cursor-not-allowed disabled:opacity-50",
            toolbarFocusRingClass,
            toggle && isActive && "bg-neutral-200/80",
        )}
        >
            <Icon className="size-4"/>
        </button>
    )
}


export const Toolbar=({documentId}:{documentId:string})=>{
    const editor = useEditorStore(
        (state) => state.editor
    );
    const [spellcheckEnabled, setSpellcheckEnabled] = useState(true);
    const section:{
        label:string;
        icon:LucideIcon;
        onClick?:()=>void;
        isActive:boolean;
        disabled?:boolean;
        toggle?:boolean;
    }[][]=[
        [
            {
                label:"Undo",
                icon:Undo2Icon,
                onClick: () =>
                    editor?.chain().focus().undo().run(),
                isActive: false,
                disabled: !editor?.can().undo(),
            },
            {
                label:"Redo",
                icon:Redo2Icon,
                onClick:()=>editor?.chain().focus().redo().run(),
                isActive:false,
                disabled:!editor?.can().redo(),
            },
            {
                label:"Print",
                icon:Printer,
                onClick:()=>window.print(),
                isActive:false,
            },
            {
                label:"Spellcheck",
                icon:SpellCheckIcon,
                onClick:()=>{
                    const nextEnabled = !spellcheckEnabled;
                    editor?.view.dom.setAttribute("spellcheck",String(nextEnabled));
                    setSpellcheckEnabled(nextEnabled);
                },
                isActive:spellcheckEnabled,
                toggle:true,
            },
        ],
        [
            {
                label:"Bold",
                icon:BoldIcon,
                 onClick:() =>editor?.chain().focus().toggleBold().run(),
                isActive:editor?.isActive("bold") || false,
                toggle:true,
            },
            {
                label:"Italic",
                icon:Italic,
                onClick:()=> editor?.chain().focus().toggleItalic().run(),
                isActive:editor?.isActive("italic") || false,
                toggle:true,
            },
            {
                label:"Underline",
                icon:Underline,
                onClick:()=>editor?.chain().focus().toggleUnderline().run(),
                isActive:editor?.isActive("underline") || false,
                toggle:true,
            },
        ],
        [
            {
                label: "Checklist",
                icon: ListTodo,
                onClick: () =>  editor?.chain().focus().toggleTaskList().run(),
                isActive:editor?.isActive("taskList") || false,
                toggle:true,
            },
            
            {
                label: "Remove text formatting",
                icon: RemoveFormattingIcon,
                onClick: () =>editor?.chain().focus().unsetAllMarks().run(),
                isActive:false,
            },
        ],

    ];


    return (
        <div className="sticky top-0 z-50 m-1 flex h-12 w-[calc(100%_-_0.5rem)] min-w-0 flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain touch-pan-x rounded-xl border-b bg-white px-2 xl:m-0 xl:h-16 xl:rounded-2xl xl:px-4 [&>*]:shrink-0">
            {section[0].map((item)=>(
                <ToolBar key={item.label} {...item} />
            ))}
            
            <Separator orientation="vertical" className="h-6 w-px bg-neutral-400"/>
                <FontFamilyButton/>

            <Separator orientation="vertical" className="h-6 w-px bg-neutral-400"/>
                <HeadingLevelButton/>
            

            <Separator orientation="vertical" className="h-6 w-px bg-neutral-400"/>
                
                <FontSizeButton/>


            <Separator orientation="vertical" className="h-6 w-px bg-neutral-400"/>
                {section[1].map((item)=>(
                    <ToolBar key={item.label} {...item} />
                ))}

                <TextColorButton/>
                <HighlightColorButton/> 


            <Separator orientation="vertical" className="h-6 w-px bg-neutral-400"/>
                <LinkButton/>
                <ImageButton documentId={documentId}/>
                <AlignButton/>
                <LineHeightButton/>
                <ListButton/>
            


            <Separator orientation="vertical" className="h-6 bg-neutral-800"/>

            {section[2].map((item)=>(
                <ToolBar key={item.label} {...item} />
            ))}
        </div>
    );
};