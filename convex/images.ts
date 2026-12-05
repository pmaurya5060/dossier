import { internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";

export const isDocumentOwned = internalQuery({
  args: {
    documentId: v.string(),
    ownerId: v.string(),
  },
  handler: async (ctx, args) => {
    const documentId = ctx.db.normalizeId("documents", args.documentId);
    if (!documentId) {
      return false;
    }

    const document = await ctx.db.get(documentId);
    return document?.ownerId === args.ownerId;
  },
});

export const register = internalMutation({
  args: {
    documentId: v.string(),
    ownerId: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const documentId = ctx.db.normalizeId("documents", args.documentId);
    if (!documentId) {
      throw new Error("Document not found.");
    }

    const document = await ctx.db.get(documentId);
    if (!document || document.ownerId !== args.ownerId) {
      throw new Error("Document not found.");
    }

    const existing = await ctx.db
      .query("imageAssets")
      .withIndex("by_storage_id", (q) => q.eq("storageId", args.storageId))
      .collect();
    if (existing.length > 0) {
      throw new Error("Image storage reference is already registered.");
    }

    const metadata = await ctx.db.system.get("_storage", args.storageId);
    if (!metadata) {
      throw new Error("Uploaded image is unavailable.");
    }

    return await ctx.db.insert("imageAssets", {
      documentId,
      ownerId: args.ownerId,
      storageId: args.storageId,
    });
  },
});

export const getForOwner = internalQuery({
  args: {
    assetId: v.string(),
    ownerId: v.string(),
  },
  handler: async (ctx, args) => {
    const assetId = ctx.db.normalizeId("imageAssets", args.assetId);
    if (!assetId) {
      return null;
    }

    const asset = await ctx.db.get(assetId);
    if (!asset || asset.ownerId !== args.ownerId) {
      return null;
    }

    const document = await ctx.db.get(asset.documentId);
    if (!document || document.ownerId !== args.ownerId) {
      return null;
    }

    const metadata = await ctx.db.system.get("_storage", asset.storageId);
    return metadata ? { storageId: asset.storageId } : null;
  },
});
