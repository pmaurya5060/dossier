import { mutation, query } from "./_generated/server";
import { ConvexError,v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { validateDocumentContent } from "../src/app/lib/document-content";
import {
  MAX_DOCUMENT_TITLE_LENGTH,
  validateDocumentTitle,
} from "../src/app/lib/document-title";
import type { JSONContent } from "@tiptap/core";

const getImageAssetIds = (content: JSONContent): string[] => {
  const assetIds: string[] = [];
  const visit = (node: JSONContent) => {
    if (node.type === "image" && typeof node.attrs?.assetId === "string") {
      assetIds.push(node.attrs.assetId);
    }
    node.content?.forEach(visit);
  };
  visit(content);
  return assetIds;
};

export const create = mutation({
  args: {
    title: v.optional(v.string()),
    content: v.optional(v.any()),
    creationKey: v.optional(v.string()),
    // Kept to return an explicit error to older clients.
    initialContent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();

    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    if (args.initialContent !== undefined) {
      throw new ConvexError(
        "Legacy initialContent is not accepted; provide canonical TipTap JSON instead",
      );
    }

    if (
      args.creationKey !== undefined &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        args.creationKey,
      )
    ) {
      throw new ConvexError("Invalid document creation key");
    }

    const title = args.title === undefined
      ? { valid: true as const, title: "Untitled document" }
      : validateDocumentTitle(args.title);
    if (!title.valid) {
      throw new ConvexError(title.error);
    }

    const content = args.content === undefined
      ? validateDocumentContent({
          type: "doc",
          content: [{ type: "paragraph" }],
        })
      : validateDocumentContent(args.content);
    if (!content.valid) {
      throw new ConvexError(content.error);
    }
    if (getImageAssetIds(content.content).length > 0) {
      throw new ConvexError("Uploaded images can only be used in an existing document.");
    }

    const creationKey = args.creationKey?.toLowerCase();
    if (creationKey) {
      const existing = await ctx.db
        .query("documents")
        .withIndex("by_owner_creation_key", (q) =>
          q.eq("ownerId", user.subject).eq("creationKey", creationKey),
        )
        .unique();
      if (existing) {
        return existing._id;
      }
    }

    return await ctx.db.insert("documents", {
      title: title.title,
      ownerId: user.subject,
      content: content.content,
      ...(creationKey ? { creationKey } : {}),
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

    if (
      args.searchTerm &&
      args.searchTerm.length > MAX_DOCUMENT_TITLE_LENGTH
    ) {
      throw new ConvexError(
        `Search terms must be ${MAX_DOCUMENT_TITLE_LENGTH} characters or fewer`,
      );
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

export const removeById = mutation({
  args: { id: v.id("documents") },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) {
      throw new ConvexError("Unauthorized");
    }
    const document = await ctx.db.get(args.id);
    if (!document) {
      throw new ConvexError("Document not found");
    }
    if (document.ownerId !== user.subject) {
      throw new ConvexError("Unauthorized");
    }

    const assets = await ctx.db
      .query("imageAssets")
      .withIndex("by_document_id", (q) => q.eq("documentId", args.id))
      .collect();
    for (const asset of assets) {
      await ctx.db.delete(asset._id);
      const remainingReferences = await ctx.db
        .query("imageAssets")
        .withIndex("by_storage_id", (q) => q.eq("storageId", asset.storageId))
        .first();
      if (!remainingReferences) {
        await ctx.storage.delete(asset.storageId);
      }
    }

    return await ctx.db.delete(args.id);
  },
});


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

    const document = await ctx.db.get(args.id);
    if (!document) {
      throw new ConvexError("Document not found");
    }

    if (document.ownerId !== user.subject) {
      throw new ConvexError("Unauthorized");
    }

    const content = validateDocumentContent(args.content);
    if (!content.valid) {
      throw new ConvexError(content.error);
    }

    const assetIds = getImageAssetIds(content.content);
    if (assetIds.length > 0) {
      const assets = await ctx.db
        .query("imageAssets")
        .withIndex("by_document_id", (q) => q.eq("documentId", args.id))
        .collect();
      for (const assetId of assetIds) {
        const asset = assets.find(
          (candidate) =>
            candidate.ownerId === user.subject &&
            candidate._id === assetId,
        );
        if (!asset || !(await ctx.db.system.get("_storage", asset.storageId))) {
          throw new ConvexError("Image reference is invalid or unavailable.");
        }
      }
    }

    await ctx.db.patch(args.id, { content: content.content });
  },
});