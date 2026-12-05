import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  documents: defineTable({
    title: v.string(),
    content: v.optional(v.any()),
    // Legacy compatibility only. New and updated documents use content.
    initialContent: v.optional(v.string()),
    ownerId: v.string(),
    updatedAt: v.optional(v.number()),
    creationKey: v.optional(v.string()),
    roomId: v.optional(v.string()),
    organizationId: v.optional(v.string()),
    teamRole: v.optional(v.union(v.literal("editor"), v.literal("viewer"))),
    lifecycleStatus: v.optional(
      v.union(v.literal("active"), v.literal("archived"), v.literal("trashed")),
    ),
  })
    .index("by_owner_id", ["ownerId"])
    .index("by_owner_creation_key", ["ownerId", "creationKey"])
    .index("by_organization_id", ["organizationId"])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["ownerId", "organizationId"],
    }),
  documentRevisions: defineTable({
    documentId: v.id("documents"),
    content: v.any(),
    createdAt: v.number(),
  }).index("by_document_created_at", ["documentId", "createdAt"]),
  imageAssets: defineTable({
    documentId: v.id("documents"),
    ownerId: v.string(),
    // Kept server-side; never expose storageId as an image URL or document attribute.
    storageId: v.id("_storage"),
  })
    .index("by_document_id", ["documentId"])
    .index("by_storage_id", ["storageId"]),
});