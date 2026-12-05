import { internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import {
  canEditDocument,
  getDocumentAccessRole,
} from "../src/app/lib/document-access";

export const getDocumentRole = internalQuery({
  args: {
    documentId: v.string(),
    subject: v.string(),
    organizationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const documentId = ctx.db.normalizeId("documents", args.documentId);
    if (!documentId) {
      return null;
    }

    const document = await ctx.db.get(documentId);
    return document
      ? getDocumentAccessRole(
          document,
          args.subject,
          args.organizationId ?? null,
        )
      : null;
  },
});

export const getDocumentEditRole = internalQuery({
  args: {
    documentId: v.string(),
    subject: v.string(),
    organizationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const documentId = ctx.db.normalizeId("documents", args.documentId);
    if (!documentId) {
      return null;
    }

    const document = await ctx.db.get(documentId);
    return document &&
      (document.lifecycleStatus === undefined ||
        document.lifecycleStatus === "active")
      ? getDocumentAccessRole(
          document,
          args.subject,
          args.organizationId ?? null,
        )
      : null;
  },
});

export const register = internalMutation({
  args: {
    documentId: v.string(),
    subject: v.string(),
    organizationId: v.optional(v.string()),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const documentId = ctx.db.normalizeId("documents", args.documentId);
    if (!documentId) {
      throw new Error("Document not found.");
    }

    const document = await ctx.db.get(documentId);
    if (
      !document ||
      !canEditDocument(
        getDocumentAccessRole(
          document,
          args.subject,
          args.organizationId ?? null,
        ),
      ) ||
      (document.lifecycleStatus !== undefined &&
        document.lifecycleStatus !== "active")
    ) {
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
      ownerId: args.subject,
      storageId: args.storageId,
    });
  },
});

export const getForAccess = internalQuery({
  args: {
    assetId: v.string(),
    subject: v.string(),
    organizationId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const assetId = ctx.db.normalizeId("imageAssets", args.assetId);
    if (!assetId) {
      return null;
    }

    const asset = await ctx.db.get(assetId);
    if (!asset) {
      return null;
    }

    const document = await ctx.db.get(asset.documentId);
    if (
      !document ||
      !getDocumentAccessRole(
        document,
        args.subject,
        args.organizationId ?? null,
      )
    ) {
      return null;
    }

    const metadata = await ctx.db.system.get("_storage", asset.storageId);
    return metadata ? { storageId: asset.storageId } : null;
  },
});
