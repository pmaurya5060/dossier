import { mutation, query } from "./_generated/server";
import { ConvexError,v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { validateDocumentTitle } from "../src/app/lib/document-title";

const isTipTapDoc = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return candidate.type === "doc" &&
    (candidate.content === undefined ||
      (Array.isArray(candidate.content) &&
        candidate.content.every(
          (node) =>
            node !== null &&
            typeof node === "object" &&
            !Array.isArray(node) &&
            typeof (node as Record<string, unknown>).type === "string",
        )));
};

export const create = mutation({
  args: {
    title: v.optional(v.string()),
    content: v.optional(v.any()),
    // Deprecated compatibility argument; ignored so new documents use only canonical JSON.
    initialContent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();

    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const title = args.title === undefined
      ? { valid: true as const, title: "Untitled document" }
      : validateDocumentTitle(args.title);
    if (!title.valid) {
      throw new ConvexError(title.error);
    }

    return await ctx.db.insert("documents", {
      title: title.title,
      ownerId: user.subject,
      content: isTipTapDoc(args.content)
        ? args.content
        : { type: "doc", content: [{ type: "paragraph" }] },
    });
  },
});


export const get = query({
  args: {
    paginationOpts: paginationOptsValidator,
    searchTerm: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();

    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const searchTerm = args.searchTerm?.trim();
    if (searchTerm) {
      return await ctx.db
        .query("documents")
        .withSearchIndex("search_title", (q) =>
          q.search("title", searchTerm).eq("ownerId", user.subject),
        )
        .paginate(args.paginationOpts);
    }

    return await ctx.db
      .query("documents")
      .withIndex("by_owner_id", (q) => q.eq("ownerId", user.subject))
      .paginate(args.paginationOpts);
  },
});

export const getById = query({
  args: {id: v.id("documents")},
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();

    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const document = await ctx.db.get(args.id);

    if (!document || document.ownerId !== user.subject) {
      return null;
    }

    return document;
  },
});

export const removeById=mutation({
  args:{id: v.id("documents")},
  handler:async(ctx,args)=>{
    const user=await ctx.auth.getUserIdentity();
    if(!user){
      throw new ConvexError("Unauthorized");
    }
    const document =await ctx.db.get(args.id);

    if(!document){
      throw new ConvexError("Document not found");
    }

    const isOwner=document.ownerId===user.subject;

    if(!isOwner){
      throw new ConvexError("Unauthorized");
    }

    return await ctx.db.delete(args.id);
  }
})


export const updateById=mutation({
  args:{id: v.id("documents"),title:v.string()},
  handler:async(ctx,args)=>{
    const user=await ctx.auth.getUserIdentity();
    if(!user){
      throw new ConvexError("Unauthorized");
    }
    const document =await ctx.db.get(args.id);

    if(!document){
      throw new ConvexError("Document not found");
    }

    const isOwner=document.ownerId===user.subject;
    
    if(!isOwner){
      throw new ConvexError("Unauthorized");
    }

    const title = validateDocumentTitle(args.title);
    if (!title.valid) {
      throw new ConvexError(title.error);
    }

    return await ctx.db.patch(args.id,{title:title.title});

  }
})

export const updateContent = mutation({
  args: {
    id: v.id("documents"),
    content: v.any(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    if (!isTipTapDoc(args.content)) {
      throw new ConvexError("Invalid TipTap document");
    }

    const document = await ctx.db.get(args.id);
    if (!document) {
      throw new ConvexError("Document not found");
    }

    if (document.ownerId !== user.subject) {
      throw new ConvexError("Unauthorized");
    }

    await ctx.db.patch(args.id, { content: args.content });
  },
});