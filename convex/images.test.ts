/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob([
  "./documents.ts",
  "./images.ts",
  "./http.ts",
  "./_generated/*.js",
]);

const gifBytes = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

const asUser = (t: ReturnType<typeof convexTest>, subject: string) =>
  t.withIdentity({
    subject,
    issuer: "https://test.clerk.accounts.dev",
    tokenIdentifier: `https://test.clerk.accounts.dev|${subject}`,
  });

const asOrganizationMember = (
  t: ReturnType<typeof convexTest>,
  subject: string,
  organizationId: string,
) =>
  t.withIdentity({
    subject,
    issuer: "https://test.clerk.accounts.dev",
    tokenIdentifier: `https://test.clerk.accounts.dev|${subject}`,
    o: { id: organizationId, rol: "member" },
  });

const createDocument = (t: ReturnType<typeof convexTest>, ownerId: string) =>
  t.run((ctx) =>
    ctx.db.insert("documents", {
      title: "Private document",
      ownerId,
      content: { type: "doc", content: [{ type: "paragraph" }] },
    }),
  );

const upload = (
  t: ReturnType<typeof convexTest>,
  subject: string,
  documentId: Id<"documents">,
  bytes = gifBytes,
  contentType = "image/gif",
) =>
  asUser(t, subject).fetch("/images/upload", {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      "X-Document-Id": documentId,
      Origin: "https://dossier.example",
    },
    body: bytes,
  });

describe("private image storage", () => {
  it("uploads, persists a canonical reference, and serves the image after reload", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-a");
    const response = await upload(t, "user-a", documentId);

    expect(response.status).toBe(201);
    const uploadResult = (await response.json()) as { assetId: string };
    const { assetId } = uploadResult;
    const asset = await t.run((ctx) =>
      ctx.db
        .query("imageAssets")
        .withIndex("by_document_id", (q) => q.eq("documentId", documentId))
        .first(),
    );
    expect(Object.keys(uploadResult)).toEqual(["assetId"]);
    expect(assetId).toBe(asset?._id);
    expect(assetId).not.toBe(asset?.storageId);
    const content = {
      type: "doc",
      content: [
        {
          type: "image",
          attrs: { src: `/api/images/${assetId}`, assetId },
        },
      ],
    };
    await asUser(t, "user-a").mutation(api.documents.updateContent, {
      id: documentId,
      content,
    });

    const reloaded = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });
    expect(reloaded?.content).toEqual(content);

    const image = await asUser(t, "user-a").fetch(
      `/images/get?assetId=${encodeURIComponent(assetId)}`,
    );
    expect(image.status).toBe(200);
    expect(image.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(gifBytes);
  });

  it("rejects unauthenticated and non-owner uploads", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-b");

    const unauthenticated = await t.fetch("/images/upload", {
      method: "POST",
      headers: { "X-Document-Id": documentId },
      body: gifBytes,
    });
    const unauthorized = await upload(t, "user-a", documentId);

    expect(unauthenticated.status).toBe(401);
    expect(unauthorized.status).toBe(404);
  });

  it("rejects unsupported, oversized, and mismatched image bytes", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-a");

    expect(
      (await upload(t, "user-a", documentId, gifBytes, "image/svg+xml")).status,
    ).toBe(415);
    expect(
      (
        await upload(
          t,
          "user-a",
          documentId,
          new Uint8Array(5 * 1024 * 1024 + 1),
          "image/gif",
        )
      ).status,
    ).toBe(413);
    expect(
      (await upload(t, "user-a", documentId, Uint8Array.from([1, 2, 3]))).status,
    ).toBe(415);
  });

  it("allows retry after an incomplete or invalid upload", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-a");

    const incomplete = await asUser(t, "user-a").fetch("/images/upload", {
      method: "POST",
      headers: {
        "Content-Type": "image/gif",
        "X-Document-Id": documentId,
      },
    });
    expect(incomplete.status).toBe(400);
    expect(
      await t.run((ctx) => ctx.db.query("imageAssets").collect()),
    ).toHaveLength(0);

    const retried = await upload(t, "user-a", documentId);
    expect(retried.status).toBe(201);
  });

  it("does not expose missing or another owner's storage references", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-b");
    const uploaded = await upload(t, "user-b", documentId);
    const { assetId } = (await uploaded.json()) as { assetId: string };

    const missing = await asUser(t, "user-b").fetch(
      "/images/get?assetId=missing",
    );
    const otherOwner = await asUser(t, "user-a").fetch(
      `/images/get?assetId=${encodeURIComponent(assetId)}`,
    );
    await expect(
      asUser(t, "user-b").mutation(api.documents.updateContent, {
        id: documentId,
        content: {
          type: "doc",
          content: [
            {
              type: "image",
              attrs: {
                src: "/api/images/forged",
                assetId: "forged",
              },
            },
          ],
        },
      }),
    ).rejects.toThrow("Image reference is invalid or unavailable.");

    expect(missing.status).toBe(404);
    expect(otherOwner.status).toBe(404);
  });

  it("deletes assets with their document without exposing public storage URLs", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-a");
    const response = await upload(t, "user-a", documentId);
    const { assetId } = (await response.json()) as { assetId: string };

    await asUser(t, "user-a").mutation(api.documents.setLifecycleStatus, {
      id: documentId,
      status: "trashed",
    });
    await asUser(t, "user-a").mutation(api.documents.removeById, {
      id: documentId,
    });

    const image = await asUser(t, "user-a").fetch(
      `/images/get?assetId=${encodeURIComponent(assetId)}`,
    );
    expect(image.status).toBe(404);
  });

  it("allows editors to upload and viewers to read shared document images", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-a");

    await asOrganizationMember(t, "user-a", "org-a").mutation(
      api.documents.setTeamShare,
      { id: documentId, role: "editor" },
    );

    const uploaded = await asOrganizationMember(
      t,
      "editor",
      "org-a",
    ).fetch("/images/upload", {
      method: "POST",
      headers: {
        "Content-Type": "image/gif",
        "X-Document-Id": documentId,
      },
      body: gifBytes,
    });
    expect(uploaded.status).toBe(201);
    const { assetId } = (await uploaded.json()) as { assetId: string };

    await asOrganizationMember(t, "editor", "org-a").mutation(
      api.documents.updateContent,
      {
        id: documentId,
        content: {
          type: "doc",
          content: [
            {
              type: "image",
              attrs: { src: `/api/images/${assetId}`, assetId },
            },
          ],
        },
      },
    );

    await asOrganizationMember(t, "user-a", "org-a").mutation(
      api.documents.setTeamShare,
      { id: documentId, role: "viewer" },
    );

    const viewerImage = await asOrganizationMember(
      t,
      "viewer",
      "org-a",
    ).fetch(`/images/get?assetId=${encodeURIComponent(assetId)}`);
    const otherTeamImage = await asOrganizationMember(
      t,
      "member-b",
      "org-b",
    ).fetch(`/images/get?assetId=${encodeURIComponent(assetId)}`);
    const viewerUpload = await asOrganizationMember(
      t,
      "viewer",
      "org-a",
    ).fetch("/images/upload", {
      method: "POST",
      headers: {
        "Content-Type": "image/gif",
        "X-Document-Id": documentId,
      },
      body: gifBytes,
    });
    const unauthenticatedImage = await t.fetch(
      `/images/get?assetId=${encodeURIComponent(assetId)}`,
    );

    expect(viewerImage.status).toBe(200);
    expect(otherTeamImage.status).toBe(404);
    expect(viewerUpload.status).toBe(404);
    expect(unauthenticatedImage.status).toBe(401);
  });

  it("keeps revision-referenced images available after restoring old content", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-a");
    const uploaded = await upload(t, "user-a", documentId);
    const { assetId } = (await uploaded.json()) as { assetId: string };
    const imageContent = {
      type: "doc",
      content: [
        {
          type: "image",
          attrs: { src: `/api/images/${assetId}`, assetId },
        },
      ],
    };

    await t.run((ctx) => ctx.db.patch(documentId, { content: imageContent }));
    await asUser(t, "user-a").mutation(api.documents.updateContent, {
      id: documentId,
      content: { type: "doc", content: [{ type: "paragraph" }] },
    });
    const revisions = await asUser(t, "user-a").query(
      api.documents.listRevisions,
      { id: documentId },
    );
    expect(revisions).toHaveLength(1);
    await asUser(t, "user-a").mutation(api.documents.restoreRevision, {
      id: documentId,
      revisionId: revisions![0]!._id,
    });

    const image = await asUser(t, "user-a").fetch(
      `/images/get?assetId=${encodeURIComponent(assetId)}`,
    );
    const document = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });
    expect(document?.content).toEqual(imageContent);
    expect(image.status).toBe(200);
  });

  it("blocks team image access and uploads after a document is archived", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t, "user-a");
    const uploaded = await upload(t, "user-a", documentId);
    const { assetId } = (await uploaded.json()) as { assetId: string };
    await asOrganizationMember(t, "user-a", "org-a").mutation(
      api.documents.setTeamShare,
      { id: documentId, role: "editor" },
    );
    await asOrganizationMember(t, "user-a", "org-a").mutation(
      api.documents.setLifecycleStatus,
      { id: documentId, status: "archived" },
    );

    const editor = asOrganizationMember(t, "editor", "org-a");
    const teamImage = await editor.fetch(
      `/images/get?assetId=${encodeURIComponent(assetId)}`,
    );
    const ownerImage = await asUser(t, "user-a").fetch(
      `/images/get?assetId=${encodeURIComponent(assetId)}`,
    );
    const uploadResponse = await editor.fetch("/images/upload", {
      method: "POST",
      headers: {
        "Content-Type": "image/gif",
        "X-Document-Id": documentId,
      },
      body: gifBytes,
    });
    const ownerUpload = await upload(t, "user-a", documentId);

    expect(teamImage.status).toBe(404);
    expect(ownerImage.status).toBe(200);
    expect(uploadResponse.status).toBe(404);
    expect(ownerUpload.status).toBe(404);
  });
});
