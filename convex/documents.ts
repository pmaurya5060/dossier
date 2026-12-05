import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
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
import type { Id } from "./_generated/dataModel";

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
const REVISION_SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000;
const lifecycleStatusValidator = v.union(
  v.literal("active"),
  v.literal("archived"),
  v.literal("trashed"),
);
type LifecycleStatus = "active" | "archived" | "trashed";

const getLifecycleStatus = (
  document: { lifecycleStatus?: LifecycleStatus },
): LifecycleStatus => document.lifecycleStatus ?? "active";

const hasValidImageReferences = async (
  ctx: MutationCtx,
  documentId: Id<"documents">,
  content: JSONContent,
): Promise<boolean> => {
  const assetIds = getImageAssetIds(content);
  if (assetIds.length === 0) return true;

  const assets = await ctx.db
    .query("imageAssets")
    .withIndex("by_document_id", (q) => q.eq("documentId", documentId))
    .collect();
  for (const assetId of assetIds) {
    const asset = assets.find((candidate) => candidate._id === assetId);
    if (!asset || !(await ctx.db.system.get("_storage", asset.storageId))) {
      return false;
    }
  }
  return true;
};

const validateImageReferences = async (
  ctx: MutationCtx,
  documentId: Id<"documents">,
  content: JSONContent,
) => {
  if (!(await hasValidImageReferences(ctx, documentId, content))) {
    throw new ConvexError("Image reference is invalid or unavailable.");
  }
};

const createRevisionSnapshot = async (
  ctx: MutationCtx,
  documentId: Id<"documents">,
  content: unknown,
  force = false,
) => {
  const validated = validateDocumentContent(content);
  if (!validated.valid) return;
  if (!(await hasValidImageReferences(ctx, documentId, validated.content))) {
    return;
  }

  const latest = await ctx.db
    .query("documentRevisions")
    .withIndex("by_document_created_at", (q) => q.eq("documentId", documentId))
    .order("desc")
    .first();
  const now = Date.now();
  if (
    !force &&
    latest &&
    now - latest.createdAt < REVISION_SNAPSHOT_INTERVAL_MS
  ) {
    return;
  }

  await ctx.db.insert("documentRevisions", {
    documentId,
    content: validated.content,
    createdAt: Math.max(now, (latest?.createdAt ?? 0) + 1),
  });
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
      updatedAt: Date.now(),
      lifecycleStatus: "active",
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
  lifecycle: LifecycleStatus;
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
    lifecycle: v.optional(lifecycleStatusValidator),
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
    const lifecycle = args.lifecycle ?? "active";

    let cursor: DocumentCursor | undefined;
    if (args.cursor !== undefined) {
      try {
        const parsed: unknown = JSON.parse(args.cursor);
        if (
          parsed === null ||
          typeof parsed !== "object" ||
          !("sort" in parsed) ||
          parsed.sort !== args.sort ||
          !("lifecycle" in parsed) ||
          parsed.lifecycle !== lifecycle ||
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
    const activeOwnedDocuments = ownedDocuments.filter(
      (document) => getLifecycleStatus(document) === lifecycle,
    );
    const teamDocuments = lifecycle === "active" && organizationId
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
    const activeTeamDocuments = teamDocuments.filter(
      (document) => getLifecycleStatus(document) === "active",
    );
    const visibleDocuments = Array.from(
      new Map(
        [...activeOwnedDocuments, ...activeTeamDocuments].map((document) => [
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
      lifecycle,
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

export const listRevisions = query({
  args: { id: v.id("documents") },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) {
      throw new ConvexError("Unauthorized");
    }

    const document = await ctx.db.get(args.id);
    if (
      !document ||
      !getDocumentAccessRole(
        document,
        user.subject,
        getActiveOrganizationId(user),
      )
    ) {
      return null;
    }

    const revisions = await ctx.db
      .query("documentRevisions")
      .withIndex("by_document_created_at", (q) => q.eq("documentId", args.id))
      .order("desc")
      .take(100);
    return revisions.filter((revision) =>
      validateDocumentContent(revision.content).valid,
    );
  },
});

export const setLifecycleStatus = mutation({
  args: {
    id: v.id("documents"),
    status: lifecycleStatusValidator,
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

    const currentStatus = getLifecycleStatus(document);
    if (currentStatus === args.status) return;
    if (currentStatus === "trashed" && args.status !== "active") {
      throw new ConvexError("Restore the document before changing its state.");
    }

    await ctx.db.patch(args.id, {
      lifecycleStatus: args.status,
      updatedAt: nextUpdatedAt(document),
    });
  },
});

export const restoreRevision = mutation({
  args: {
    id: v.id("documents"),
    revisionId: v.id("documentRevisions"),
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
    if (getLifecycleStatus(document) !== "active") {
      throw new ConvexError("Document is not active.");
    }

    const revision = await ctx.db.get(args.revisionId);
    if (!revision || revision.documentId !== args.id) {
      throw new ConvexError("Revision not found");
    }
    const content = validateDocumentContent(revision.content);
    if (!content.valid) {
      throw new ConvexError("Revision content is invalid.");
    }
    await validateImageReferences(ctx, args.id, content.content);

    const currentContent = validateDocumentContent(document.content);
    if (
      !currentContent.valid ||
      JSON.stringify(currentContent.content) !== JSON.stringify(content.content)
    ) {
      await createRevisionSnapshot(ctx, args.id, document.content, true);
      await ctx.db.patch(args.id, {
        content: content.content,
        updatedAt: nextUpdatedAt(document),
      });
    }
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
    if (getLifecycleStatus(document) !== "trashed") {
      throw new ConvexError("Move the document to trash first.");
    }

    const revisions = await ctx.db
      .query("documentRevisions")
      .withIndex("by_document_created_at", (q) => q.eq("documentId", args.id))
      .collect();
    for (const revision of revisions) {
      await ctx.db.delete(revision._id);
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
    if (getLifecycleStatus(document) !== "active") {
      throw new ConvexError("Document is not active.");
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
    if (getLifecycleStatus(document) !== "active") {
      throw new ConvexError("Document is not active.");
    }

    const content = validateDocumentContent(args.content);
    if (!content.valid) {
      throw new ConvexError(content.error);
    }

    await validateImageReferences(ctx, args.id, content.content);

    const previousContent = validateDocumentContent(document.content);
    if (
      previousContent.valid &&
      JSON.stringify(previousContent.content) !== JSON.stringify(content.content)
    ) {
      await createRevisionSnapshot(ctx, args.id, previousContent.content);
    }

    await ctx.db.patch(args.id, {
      content: content.content,
      updatedAt: nextUpdatedAt(document),
    });
  },
});