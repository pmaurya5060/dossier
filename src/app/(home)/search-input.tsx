"use client"

import { SearchIcon, XIcon } from "lucide-react"
import { useRef } from "react"
import { Button } from "@/src/components/ui/button"
import { useSearchParam } from "@/src/hooks/use-search-param"
import { MAX_DOCUMENT_TITLE_LENGTH } from "@/src/app/lib/document-title"

export const SearchInput = () => {
    const [value, setSearchParam] = useSearchParam("search")
    const inputRef = useRef<HTMLInputElement>(null)

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchParam(e.target.value)
    }

    const handleClear = () => {
        setSearchParam("")
        inputRef.current?.blur()
    }

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()

        const trimmedValue = value.trim()
        setSearchParam(trimmedValue)
        inputRef.current?.blur()
    }

    return (
        <div className="flex w-full items-center justify-center">
            <form
                onSubmit={handleSubmit}
                className="relative w-full max-w-180"
            >
                <input
                    value={value}
                    onChange={handleChange}
                    ref={inputRef}
                    aria-label="Search documents"
                    maxLength={MAX_DOCUMENT_TITLE_LENGTH}
                    placeholder="Search..."
                    className="md:text-base placeholder:text-neutral-800 px-14 w-full border-none focus-visible:shadow-[0_1px_1px_0_rgba(65,69,73,0.3),0_1px_3px_0_rgba(65,69,73,0.15)] bg-[#F0F4F8] rounded-full h-12 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus:bg-white"
                />
                <Button
                    type="submit"
                    variant="ghost"
                    size="icon"
                    aria-label="Submit document search"
                    className="absolute left-3 top-1/2 -translate-y-1/2 [&_svg]:size-5 rounded-full"
                >
                    <SearchIcon />
                </Button>
                <Button
                    onClick={handleClear}
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 [&_svg]:size-5 rounded-full"
                >
                    <XIcon />
                </Button>
            </form>
        </div>
    )
}