import { mutation, query } from "./_generated/server";
import { ConvexError,v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { validateDocumentContent } from "../src/app/lib/document-content";
import {
  MAX_DOCUMENT_TITLE_LENGTH,
  validateDocumentTitle,
} from "../src/app/lib/document-title";
import {
  canEditDocument,
  getDocumentAccessRole,
} from "../src/app/lib/document-access";
import { getActiveOrganizationId } from "./lib/organization-claims";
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

const nextUpdatedAt = (document: { updatedAt?: number; _creationTime: number }) =>
  Math.max(Date.now(), (document.updatedAt ?? document._creationTime) + 1);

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
      updatedAt: Date.now(),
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

const documentSortValidator = v.union(
  v.literal("title-asc"),
  v.literal("title-desc"),
  v.literal("modified-desc"),
  v.literal("modified-asc"),
);

type DocumentSort =
  | "title-asc"
  | "title-desc"
  | "modified-desc"
  | "modified-asc";

type DocumentCursor = {
  sort: DocumentSort;
  value: string | number;
  id: string;
};

const compareDocumentCursor = (
  left: DocumentCursor,
  right: DocumentCursor,
): number => {
  const primary =
    typeof left.value === "string" && typeof right.value === "string"
      ? left.value.localeCompare(right.value, "en", { sensitivity: "base" })
      : Number(left.value) - Number(right.value);
  const direction =
    left.sort === "title-desc" || left.sort === "modified-desc" ? -1 : 1;
  return primary * direction || left.id.localeCompare(right.id);
};

export const getSorted = query({
  args: {
    searchTerm: v.optional(v.string()),
    sort: documentSortValidator,
    cursor: v.optional(v.string()),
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

    let cursor: DocumentCursor | undefined;
    if (args.cursor !== undefined) {
      try {
        const parsed: unknown = JSON.parse(args.cursor);
        if (
          parsed === null ||
          typeof parsed !== "object" ||
          !("sort" in parsed) ||
          parsed.sort !== args.sort ||
          !("value" in parsed) ||
          !("id" in parsed) ||
          typeof parsed.id !== "string" ||
          !ctx.db.normalizeId("documents", parsed.id) ||
          (args.sort.startsWith("title-")
            ? typeof parsed.value !== "string"
            : typeof parsed.value !== "number" ||
              !Number.isFinite(parsed.value))
        ) {
          throw new Error("Invalid cursor");
        }
        cursor = parsed as DocumentCursor;
      } catch {
        throw new ConvexError("Invalid document list cursor");
      }
    }

    const searchTerm = args.searchTerm?.trim();
    const organizationId = getActiveOrganizationId(user);
    const ownedDocuments = searchTerm
      ? await ctx.db
          .query("documents")
          .withSearchIndex("search_title", (q) =>
            q.search("title", searchTerm).eq("ownerId", user.subject),
          )
          .collect()
      : await ctx.db
          .query("documents")
          .withIndex("by_owner_id", (q) => q.eq("ownerId", user.subject))
          .collect();
    const teamDocuments = organizationId
      ? searchTerm
        ? await ctx.db
            .query("documents")
            .withSearchIndex("search_title", (q) =>
              q.search("title", searchTerm).eq("organizationId", organizationId),
            )
            .collect()
        : await ctx.db
            .query("documents")
            .withIndex("by_organization_id", (q) =>
              q.eq("organizationId", organizationId),
            )
            .collect()
      : [];
    const visibleDocuments = Array.from(
      new Map(
        [...ownedDocuments, ...teamDocuments].map((document) => [
          document._id,
          document,
        ]),
      ).values(),
    ).flatMap((document) => {
      const accessRole = getDocumentAccessRole(
        document,
        user.subject,
        organizationId,
      );
      return accessRole ? [{ ...document, accessRole }] : [];
    });

    const getCursor = (
      document: (typeof visibleDocuments)[number],
    ): DocumentCursor => ({
      sort: args.sort,
      value: args.sort.startsWith("title-")
        ? document.title
        : (document.updatedAt ?? document._creationTime),
      id: document._id,
    });

    const sorted = visibleDocuments.sort((left, right) =>
      compareDocumentCursor(getCursor(left), getCursor(right)),
    );
    const remaining = cursor
      ? sorted.filter((document) =>
          compareDocumentCursor(getCursor(document), cursor!) > 0,
        )
      : sorted;
    const page = remaining.slice(0, 5);
    const isDone = remaining.length <= page.length;

    return {
      page,
      continueCursor:
        isDone || page.length === 0
          ? null
          : JSON.stringify(getCursor(page[page.length - 1])),
      isDone,
    };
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

    if (!document) {
      return null;
    }

    const accessRole = getDocumentAccessRole(
      document,
      user.subject,
      getActiveOrganizationId(user),
    );
    return accessRole ? { ...document, accessRole } : null;
  },
});

export const getTeamShare = query({
  args: { id: v.id("documents") },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const document = await ctx.db.get(args.id);
    if (!document || document.ownerId !== user.subject) {
      throw new ConvexError("Unauthorized");
    }

    const organizationId = getActiveOrganizationId(user);
    return {
      hasActiveOrganization: organizationId !== null,
      role:
        organizationId && document.organizationId === organizationId
          ? document.teamRole ?? null
          : null,
      sharedElsewhere:
        document.teamRole !== undefined &&
        document.organizationId !== organizationId,
    };
  },
});

export const setTeamShare = mutation({
  args: {
    id: v.id("documents"),
    role: v.union(v.literal("editor"), v.literal("viewer"), v.null()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const document = await ctx.db.get(args.id);
    if (!document || document.ownerId !== user.subject) {
      throw new ConvexError("Unauthorized");
    }

    if (args.role === null) {
      await ctx.db.patch(args.id, {
        organizationId: undefined,
        teamRole: undefined,
        updatedAt: nextUpdatedAt(document),
      });
      return;
    }

    const organizationId = getActiveOrganizationId(user);
    if (!organizationId) {
      throw new ConvexError("Select an active organization before sharing.");
    }
    if (
      document.teamRole !== undefined &&
      document.organizationId !== organizationId
    ) {
      throw new ConvexError(
        "Stop sharing with the current organization before changing teams.",
      );
    }

    await ctx.db.patch(args.id, {
      organizationId,
      teamRole: args.role,
      updatedAt: nextUpdatedAt(document),
    });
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

    const accessRole = getDocumentAccessRole(
      document,
      user.subject,
      getActiveOrganizationId(user),
    );
    if (!canEditDocument(accessRole)) {
      throw new ConvexError("Unauthorized");
    }

    const title = validateDocumentTitle(args.title);
    if (!title.valid) {
      throw new ConvexError(title.error);
    }

    return await ctx.db.patch(args.id, {
      title: title.title,
      updatedAt: nextUpdatedAt(document),
    });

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

    const accessRole = getDocumentAccessRole(
      document,
      user.subject,
      getActiveOrganizationId(user),
    );
    if (!canEditDocument(accessRole)) {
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
            candidate._id === assetId,
        );
        if (!asset || !(await ctx.db.system.get("_storage", asset.storageId))) {
          throw new ConvexError("Image reference is invalid or unavailable.");
        }
      }
    }

    await ctx.db.patch(args.id, {
      content: content.content,
      updatedAt: nextUpdatedAt(document),
    });
  },
});