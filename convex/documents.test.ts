/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";
import { DocumentAutosave } from "../src/app/documents/[documentid]/document-autosave";
import { saveDocumentTitle } from "../src/app/lib/document-title";
import { MAX_DOCUMENT_CONTENT_BYTES } from "../src/app/lib/document-content";
import { templates } from "../src/constants/templates";

const modules = import.meta.glob([
  "./documents.ts",
  "./images.ts",
  "./_generated/*.js",
]);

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

const pagination = (numItems: number, cursor: string | null = null) => ({
  numItems,
  cursor,
});

describe("documents.get", () => {
  it("returns only documents owned by the authenticated user", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("documents", {
        title: "Alice document",
        ownerId: "user-a",
      });
      await ctx.db.insert("documents", {
        title: "Bob document",
        ownerId: "user-b",
      });
      await ctx.db.insert("documents", {
        title: "Organization-tagged Bob document",
        ownerId: "user-b",
        organizationId: "org-a",
      });
    });

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
    });

    expect(result.page.map((document) => document.title)).toEqual([
      "Alice document",
    ]);
  });

  it("rejects unauthenticated listing requests", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.query(api.documents.get, { paginationOpts: pagination(10) }),
    ).rejects.toThrow("Unauthorized");
  });

  it("does not grant access based on organizationId", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      await ctx.db.insert("documents", {
        title: "Organization-tagged document",
        ownerId: "user-b",
        organizationId: "org-a",
      });
    });

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
    });

    expect(result.page).toEqual([]);
  });

  it("returns an empty page when the user has no documents", async () => {
    const t = convexTest(schema, modules);

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("paginates only the authenticated user's documents", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      for (let index = 1; index <= 5; index += 1) {
        await ctx.db.insert("documents", {
          title: `Alice document ${index}`,
          ownerId: "user-a",
        });
      }

      for (let index = 1; index <= 3; index += 1) {
        await ctx.db.insert("documents", {
          title: `Bob document ${index}`,
          ownerId: "user-b",
        });
      }
    });

    const alice = asUser(t, "user-a");
    const firstPage = await alice.query(api.documents.get, {
      paginationOpts: pagination(2),
    });
    const secondPage = await alice.query(api.documents.get, {
      paginationOpts: pagination(2, firstPage.continueCursor),
    });
    const thirdPage = await alice.query(api.documents.get, {
      paginationOpts: pagination(2, secondPage.continueCursor),
    });

    const allDocuments = [
      ...firstPage.page,
      ...secondPage.page,
      ...thirdPage.page,
    ];

    expect(allDocuments).toHaveLength(5);
    expect(allDocuments.every((document) => document.ownerId === "user-a")).toBe(
      true,
    );
    expect(firstPage.isDone).toBe(false);
    expect(secondPage.isDone).toBe(false);
    expect(thirdPage.isDone).toBe(true);
  });
});

describe("documents.get title search", () => {
  it("matches complete title terms case-insensitively", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      await ctx.db.insert("documents", {
        title: "Quarterly Report",
        ownerId: "user-a",
      });
      await ctx.db.insert("documents", {
        title: "Project Plan",
        ownerId: "user-a",
      });
    });

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
      searchTerm: "REPORT",
    });

    expect(result.page.map((document) => document.title)).toEqual([
      "Quarterly Report",
    ]);
  });

  it("supports partial prefix matches", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      await ctx.db.insert("documents", {
        title: "Project Proposal",
        ownerId: "user-a",
      });
      await ctx.db.insert("documents", {
        title: "Personal Notes",
        ownerId: "user-a",
      });
    });

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
      searchTerm: "proj",
    });

    expect(result.page.map((document) => document.title)).toEqual([
      "Project Proposal",
    ]);
  });

  it("returns an empty page when no titles match", async () => {
    const t = convexTest(schema, modules);
    await t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Meeting Notes",
        ownerId: "user-a",
      }),
    );

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
      searchTerm: "invoice",
    });

    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(true);
  });

  it("restores the owner list when the search term is cleared", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      await ctx.db.insert("documents", {
        title: "Alice Notes",
        ownerId: "user-a",
      });
      await ctx.db.insert("documents", {
        title: "Bob Notes",
        ownerId: "user-b",
      });
    });

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
      searchTerm: "   ",
    });

    expect(result.page.map((document) => document.title)).toEqual([
      "Alice Notes",
    ]);
  });

  it("restricts matches to the authenticated owner, not organizationId", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      await ctx.db.insert("documents", {
        title: "Private Project",
        ownerId: "user-b",
      });
      await ctx.db.insert("documents", {
        title: "Organization Project",
        ownerId: "user-b",
        organizationId: "org-a",
      });
      await ctx.db.insert("documents", {
        title: "Alice Project",
        ownerId: "user-a",
      });
    });

    const result = await asUser(t, "user-a").query(api.documents.get, {
      paginationOpts: pagination(10),
      searchTerm: "project",
    });

    expect(result.page.map((document) => document.title)).toEqual([
      "Alice Project",
    ]);
    expect(result.page.every((document) => document.ownerId === "user-a")).toBe(
      true,
    );
  });

  it("rejects unauthenticated title searches", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.query(api.documents.get, {
        paginationOpts: pagination(10),
        searchTerm: "private",
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects search terms above the shared title-length limit", async () => {
    const t = convexTest(schema, modules);

    await expect(
      asUser(t, "user-a").query(api.documents.get, {
        paginationOpts: pagination(10),
        searchTerm: "a".repeat(121),
      }),
    ).rejects.toThrow("Search terms must be 120 characters or fewer");
  });

  it("paginates search results", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      for (let index = 1; index <= 5; index += 1) {
        await ctx.db.insert("documents", {
          title: `Project Document ${index}`,
          ownerId: "user-a",
        });
      }
      await ctx.db.insert("documents", {
        title: "Other document",
        ownerId: "user-a",
      });
    });

    const alice = asUser(t, "user-a");
    const firstPage = await alice.query(api.documents.get, {
      paginationOpts: pagination(2),
      searchTerm: "project",
    });
    const secondPage = await alice.query(api.documents.get, {
      paginationOpts: pagination(2, firstPage.continueCursor),
      searchTerm: "project",
    });
    const thirdPage = await alice.query(api.documents.get, {
      paginationOpts: pagination(2, secondPage.continueCursor),
      searchTerm: "project",
    });

    const results = [...firstPage.page, ...secondPage.page, ...thirdPage.page];
    expect(results).toHaveLength(5);
    expect(results.every((document) => document.title.startsWith("Project"))).toBe(
      true,
    );
    expect(firstPage.isDone).toBe(false);
    expect(secondPage.isDone).toBe(false);
    expect(thirdPage.isDone).toBe(true);
  });
});

describe("documents.getSorted", () => {
  it("sorts by title and modification time with stable paginated results", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      for (const [title, updatedAt] of [
        ["Delta", 60],
        ["Bravo", 10],
        ["Foxtrot", 50],
        ["Alpha", 20],
        ["Echo", 40],
        ["Charlie", 30],
        ["Alpha", 20],
      ] as const) {
        await ctx.db.insert("documents", {
          title,
          ownerId: "user-a",
          updatedAt,
        });
      }
      await ctx.db.insert("documents", {
        title: "Private newest",
        ownerId: "user-b",
        updatedAt: 100,
      });
    });

    const alice = asUser(t, "user-a");
    const firstTitlePage = await alice.query(api.documents.getSorted, {
      sort: "title-asc",
    });
    const secondTitlePage = await alice.query(api.documents.getSorted, {
      sort: "title-asc",
      cursor: firstTitlePage.continueCursor ?? undefined,
    });
    const firstByModified = await alice.query(api.documents.getSorted, {
      sort: "modified-desc",
    });
    const firstOldest = await alice.query(api.documents.getSorted, {
      sort: "modified-asc",
    });
    const firstTitleDescending = await alice.query(api.documents.getSorted, {
      sort: "title-desc",
    });

    const titlePages = [...firstTitlePage.page, ...secondTitlePage.page];
    expect(titlePages.map((document) => document.title)).toEqual([
      "Alpha",
      "Alpha",
      "Bravo",
      "Charlie",
      "Delta",
      "Echo",
      "Foxtrot",
    ]);
    expect(new Set(titlePages.map((document) => document._id)).size).toBe(7);
    expect(firstTitlePage.isDone).toBe(false);
    expect(secondTitlePage.isDone).toBe(true);
    expect(firstByModified.page.map((document) => document.updatedAt)).toEqual([
      60, 50, 40, 30, 20,
    ]);
    expect(firstOldest.page.map((document) => document.updatedAt)).toEqual([
      10, 20, 20, 30, 40,
    ]);
    expect(firstTitleDescending.page.map((document) => document.title)).toEqual([
      "Foxtrot",
      "Echo",
      "Delta",
      "Charlie",
      "Bravo",
    ]);
    expect(titlePages.every((document) => document.ownerId === "user-a")).toBe(
      true,
    );
  });

  it("keeps search owner-scoped while sorting across pages", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      for (let index = 1; index <= 6; index += 1) {
        await ctx.db.insert("documents", {
          title: `Project ${String(index).padStart(2, "0")}`,
          ownerId: "user-a",
          updatedAt: index,
        });
      }
      await ctx.db.insert("documents", {
        title: "Project private",
        ownerId: "user-b",
        updatedAt: 100,
      });
    });

    const alice = asUser(t, "user-a");
    const firstPage = await alice.query(api.documents.getSorted, {
      sort: "title-asc",
      searchTerm: "proj",
    });
    const secondPage = await alice.query(api.documents.getSorted, {
      sort: "title-asc",
      searchTerm: "proj",
      cursor: firstPage.continueCursor ?? undefined,
    });
    const results = [...firstPage.page, ...secondPage.page];

    expect(results.map((document) => document.title)).toEqual([
      "Project 01",
      "Project 02",
      "Project 03",
      "Project 04",
      "Project 05",
      "Project 06",
    ]);
    expect(results.every((document) => document.ownerId === "user-a")).toBe(
      true,
    );
    expect(secondPage.isDone).toBe(true);
  });

  it("requires authentication and rejects invalid cursors", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.query(api.documents.getSorted, { sort: "title-asc" }),
    ).rejects.toThrow("Unauthorized");
    await expect(
      asUser(t, "user-a").query(api.documents.getSorted, {
        sort: "title-asc",
        cursor: "not-json",
      }),
    ).rejects.toThrow("Invalid document list cursor");
  });
});

describe("documents.getById", () => {
  it("allows the owner to retrieve their document", async () => {
    const t = convexTest(schema, modules);
    const documentId = await t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Alice document",
        ownerId: "user-a",
      }),
    );

    const result = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });

    expect(result).toMatchObject({
      _id: documentId,
      title: "Alice document",
      ownerId: "user-a",
    });
  });

  describe("TipTap JSON content", () => {
    const tipTapDoc = (text: string) => ({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text }],
        },
      ],
    });
    const contentAtByteLimit = (extraCharacters = 0) => {
      const emptyContent = tipTapDoc("");
      const textLength =
        MAX_DOCUMENT_CONTENT_BYTES -
        new TextEncoder().encode(JSON.stringify(emptyContent)).byteLength +
        extraCharacters;
      return tipTapDoc("a".repeat(textLength));
    };

    it.each(templates)(
      "creates and reloads the $id template content",
      async (template) => {
        const t = convexTest(schema, modules);
        const index = templates.indexOf(template);
        const documentId = await asUser(t, "user-a").mutation(
          api.documents.create,
          {
            title: template.label,
            content: template.content,
            creationKey: `00000000-0000-4000-8000-${index
              .toString(16)
              .padStart(12, "0")}`,
          },
        );

        const reloaded = await asUser(t, "user-a").query(
          api.documents.getById,
          { id: documentId },
        );
        expect(reloaded?.content).toEqual(template.content);
      },
    );

    it("returns the original document ID when a template creation is retried", async () => {
      const t = convexTest(schema, modules);
      const template = templates.find(
        (candidate) => candidate.id === "software-proposal",
      );
      if (!template) {
        throw new Error("Software proposal template is missing");
      }

      const args = {
        title: template.label,
        content: template.content,
        creationKey: "a1c9ed77-73f0-47a2-b12b-f0cb1114013d",
      };
      const alice = asUser(t, "user-a");
      const firstId = await alice.mutation(api.documents.create, args);
      const retryId = await alice.mutation(api.documents.create, args);
      const bobId = await asUser(t, "user-b").mutation(
        api.documents.create,
        args,
      );
      const documents = await alice.query(api.documents.get, {
        paginationOpts: pagination(10),
      });

      expect(retryId).toBe(firstId);
      expect(bobId).not.toBe(firstId);
      expect(documents.page).toHaveLength(1);
    });

    it("creates a document with canonical TipTap JSON", async () => {
      const t = convexTest(schema, modules);
      const documentId = await asUser(t, "user-a").mutation(
        api.documents.create,
        {
          title: "Alice document",
          content: tipTapDoc("Created content"),
        },
      );

      const document = await t.run((ctx) => ctx.db.get(documentId));
      expect(document).toMatchObject({
        title: "Alice document",
        ownerId: "user-a",
        content: tipTapDoc("Created content"),
      });
    });

    it("enforces title and content limits during creation", async () => {
      const t = convexTest(schema, modules);
      const atLimit = contentAtByteLimit();

      const documentId = await asUser(t, "user-a").mutation(
        api.documents.create,
        {
          title: "a".repeat(120),
          content: atLimit,
        },
      );
      const created = await asUser(t, "user-a").query(api.documents.getById, {
        id: documentId,
      });
      expect(created?.title).toBe("a".repeat(120));
      expect(created?.content).toEqual(atLimit);

      await expect(
        asUser(t, "user-a").mutation(api.documents.create, {
          title: "a".repeat(121),
          content: tipTapDoc("Within content limit"),
        }),
      ).rejects.toThrow("120 characters or fewer");

      await expect(
        asUser(t, "user-a").mutation(api.documents.create, {
          title: "Invalid content",
          content: contentAtByteLimit(1),
        }),
      ).rejects.toThrow("512 KiB or smaller");

      await expect(
        asUser(t, "user-a").mutation(api.documents.create, {
          title: "   ",
        }),
      ).rejects.toThrow("title is required");
    });

    it("rejects unauthenticated document creation", async () => {
      const t = convexTest(schema, modules);

      await expect(
        t.mutation(api.documents.create, {
          title: "Unauthenticated document",
          content: tipTapDoc("Not allowed"),
        }),
      ).rejects.toThrow("Unauthorized");
    });

    it("rejects invalid supplied content instead of silently replacing it", async () => {
      const t = convexTest(schema, modules);

      await expect(
        asUser(t, "user-a").mutation(api.documents.create, {
          title: "Invalid document",
          content: { type: "doc", content: [] },
        }),
      ).rejects.toThrow("valid TipTap JSON");
    });

    it("rejects legacy HTML creation input without altering stored legacy documents", async () => {
      const t = convexTest(schema, modules);
      const legacyId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Existing legacy document",
          ownerId: "user-a",
          initialContent: "<p>Existing content</p>",
        }),
      );

      await expect(
        asUser(t, "user-a").mutation(api.documents.create, {
          title: "New document",
          initialContent: "<p>New legacy content</p>",
        }),
      ).rejects.toThrow("Legacy initialContent is not accepted");

      const legacy = await asUser(t, "user-a").query(api.documents.getById, {
        id: legacyId,
      });
      expect(legacy?.initialContent).toBe("<p>Existing content</p>");
    });

    it("enforces the exact content byte limit on owner updates", async () => {
      const t = convexTest(schema, modules);
      const documentId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Alice document",
          ownerId: "user-a",
          content: tipTapDoc("Before"),
        }),
      );
      const alice = asUser(t, "user-a");
      const atLimit = contentAtByteLimit();

      expect(
        new TextEncoder().encode(JSON.stringify(atLimit)).byteLength,
      ).toBe(MAX_DOCUMENT_CONTENT_BYTES);
      await alice.mutation(api.documents.updateContent, {
        id: documentId,
        content: atLimit,
      });

      const justOverLimit = contentAtByteLimit(1);
      await expect(
        alice.mutation(api.documents.updateContent, {
          id: documentId,
          content: justOverLimit,
        }),
      ).rejects.toThrow("512 KiB or smaller");

      const persisted = await alice.query(api.documents.getById, {
        id: documentId,
      });
      expect(persisted?.content).toEqual(atLimit);
    });

    it.each([
      ["empty document content", { type: "doc", content: [] }],
      [
        "malformed node shape",
        { type: "doc", content: [{ type: "paragraph", text: "invalid" }] },
      ],
      ["unexpected node", { type: "doc", content: [{ type: "script" }] }],
    ])("rejects %s without modifying saved content", async (_label, content) => {
      const t = convexTest(schema, modules);
      const original = tipTapDoc("Keep this");
      const documentId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Alice document",
          ownerId: "user-a",
          content: original,
        }),
      );

      await expect(
        asUser(t, "user-a").mutation(api.documents.updateContent, {
          id: documentId,
          content,
        }),
      ).rejects.toThrow("valid TipTap JSON");

      const persisted = await t.run((ctx) => ctx.db.get(documentId));
      expect(persisted?.content).toEqual(original);
    });

    it("updates and reloads canonical content for the owner", async () => {
      const t = convexTest(schema, modules);
      const documentId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Alice document",
          ownerId: "user-a",
          content: tipTapDoc("Before"),
        }),
      );

      await asUser(t, "user-a").mutation(api.documents.updateContent, {
        id: documentId,
        content: tipTapDoc("After"),
      });

      const reloaded = await asUser(t, "user-a").query(
        api.documents.getById,
        { id: documentId },
      );
      expect(reloaded?.content).toEqual(tipTapDoc("After"));
    });

    it("reloads the latest content persisted by the autosave pipeline", async () => {
      const t = convexTest(schema, modules);
      const documentId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Alice document",
          ownerId: "user-a",
          content: tipTapDoc("Initial"),
        }),
      );
      const alice = asUser(t, "user-a");
      const autosave = new DocumentAutosave({
        initialContent: tipTapDoc("Initial"),
        save: (content) =>
          alice.mutation(api.documents.updateContent, {
            id: documentId,
            content,
          }),
        onStatusChange: vi.fn(),
      });

      autosave.update(tipTapDoc("Intermediate"));
      autosave.update(tipTapDoc("Latest saved content"));
      await autosave.saveNow();

      const reloaded = await alice.query(api.documents.getById, {
        id: documentId,
      });
      expect(reloaded?.content).toEqual(tipTapDoc("Latest saved content"));
    });

    it("denies content update to a non-owner", async () => {
      const t = convexTest(schema, modules);
      const documentId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Private document",
          ownerId: "user-b",
          content: tipTapDoc("Private"),
        }),
      );

      await expect(
        asUser(t, "user-a").mutation(api.documents.updateContent, {
          id: documentId,
          content: tipTapDoc("Changed"),
        }),
      ).rejects.toThrow("Unauthorized");
    });

    it("rejects unauthenticated content updates", async () => {
      const t = convexTest(schema, modules);
      const documentId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Private document",
          ownerId: "user-a",
          content: tipTapDoc("Private"),
        }),
      );

      await expect(
        t.mutation(api.documents.updateContent, {
          id: documentId,
          content: tipTapDoc("Changed"),
        }),
      ).rejects.toThrow("Unauthorized");
    });

    it("handles documents with missing or legacy content safely", async () => {
      const t = convexTest(schema, modules);
      const missingId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Missing content",
          ownerId: "user-a",
        }),
      );
      const legacyId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Legacy content",
          ownerId: "user-a",
          initialContent: "<p>Legacy HTML</p>",
        }),
      );

      const missing = await asUser(t, "user-a").query(
        api.documents.getById,
        { id: missingId },
      );
      const legacy = await asUser(t, "user-a").query(
        api.documents.getById,
        { id: legacyId },
      );

      expect(missing?.content).toBeUndefined();
      expect(legacy?.initialContent).toBe("<p>Legacy HTML</p>");
    });

    it("rejects non-TipTap content payloads", async () => {
      const t = convexTest(schema, modules);
      const documentId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Alice document",
          ownerId: "user-a",
        }),
      );

      await expect(
        asUser(t, "user-a").mutation(api.documents.updateContent, {
          id: documentId,
          content: "<p>Not canonical JSON</p>",
        }),
      ).rejects.toThrow("valid TipTap JSON");
    });
  });

  it("does not return another user's document", async () => {
    const t = convexTest(schema, modules);
    const documentId = await t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Private document",
        ownerId: "user-b",
      }),
    );

    const result = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });

    expect(result).toBeNull();
  });

  it("rejects unauthenticated retrieval", async () => {
    const t = convexTest(schema, modules);
    const documentId = await t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Private document",
        ownerId: "user-a",
      }),
    );

    await expect(
      t.query(api.documents.getById, { id: documentId }),
    ).rejects.toThrow("Unauthorized");
  });

  it("returns null for a missing document", async () => {
    const t = convexTest(schema, modules);
    const documentId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("documents", {
        title: "Deleted document",
        ownerId: "user-a",
      });
      await ctx.db.delete(id);
      return id;
    });

    const result = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });

    expect(result).toBeNull();
  });

  it("does not grant access to organization-tagged documents", async () => {
    const t = convexTest(schema, modules);
    const documentId = await t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Organization document",
        ownerId: "user-b",
        organizationId: "org-a",
      }),
    );

    const result = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });

    expect(result).toBeNull();
  });

  it("rejects invalid document IDs without returning document data", async () => {
    const t = convexTest(schema, modules);

    await expect(
      asUser(t, "user-a").query(api.documents.getById, {
        id: "invalid-id" as Id<"documents">,
      }),
    ).rejects.toThrow();
  });
});

describe("documents.updateById", () => {
  const createDocument = (t: ReturnType<typeof convexTest>) =>
    t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Original title",
        ownerId: "user-a",
      }),
    );

  it("allows the owner to rename and reloads the trimmed title", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);

    await asUser(t, "user-a").mutation(api.documents.updateById, {
      id: documentId,
      title: "  Project brief  ",
    });

    const reloaded = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });
    expect(reloaded?.title).toBe("Project brief");
  });

  it("updates the modification timestamp on title and content changes", async () => {
    const t = convexTest(schema, modules);
    const documentId = await t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Original title",
        ownerId: "user-a",
        content: {
          type: "doc",
          content: [{ type: "paragraph" }],
        },
        updatedAt: 1,
      }),
    );
    const alice = asUser(t, "user-a");

    await alice.mutation(api.documents.updateById, {
      id: documentId,
      title: "Renamed",
    });
    const afterRename = await alice.query(api.documents.getById, {
      id: documentId,
    });
    expect(afterRename?.updatedAt).toBeGreaterThan(1);

    await alice.mutation(api.documents.updateContent, {
      id: documentId,
      content: {
        type: "doc",
        content: [{ type: "paragraph" }],
      },
    });
    const afterEdit = await alice.query(api.documents.getById, {
      id: documentId,
    });
    expect(afterEdit?.updatedAt).toBeGreaterThan(afterRename!.updatedAt!);
  });

  it("accepts a title exactly at the 120-character limit", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);
    const title = "a".repeat(120);

    await asUser(t, "user-a").mutation(api.documents.updateById, {
      id: documentId,
      title,
    });

    const reloaded = await asUser(t, "user-a").query(api.documents.getById, {
      id: documentId,
    });
    expect(reloaded?.title).toBe(title);
  });
  it("denies rename attempts by non-owners", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);

    await expect(
      asUser(t, "user-b").mutation(api.documents.updateById, {
        id: documentId,
        title: "Changed title",
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects unauthenticated rename attempts", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);

    await expect(
      t.mutation(api.documents.updateById, {
        id: documentId,
        title: "Changed title",
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it.each([
    ["empty", "   "],
    ["too long", "a".repeat(121)],
    ["control characters", "line\nbreak"],
  ])("rejects %s titles", async (_description, title) => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);

    await expect(
      asUser(t, "user-a").mutation(api.documents.updateById, {
        id: documentId,
        title,
      }),
    ).rejects.toThrow();

    const unchanged = await t.run((ctx) => ctx.db.get(documentId));
    expect(unchanged?.title).toBe("Original title");
  });
});

describe("saveDocumentTitle", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("team document access", () => {
    const createDocument = (t: ReturnType<typeof convexTest>) =>
      t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Team document",
          ownerId: "owner",
          content: { type: "doc", content: [{ type: "paragraph" }] },
        }),
      );

    it("shares to a verified active organization with viewer access", async () => {
      const t = convexTest(schema, modules);
      const documentId = await createDocument(t);

      await asOrganizationMember(t, "owner", "org-a").mutation(
        api.documents.setTeamShare,
        { id: documentId, role: "viewer" },
      );

      const viewer = asOrganizationMember(t, "member-a", "org-a");
      const document = await viewer.query(api.documents.getById, {
        id: documentId,
      });
      const list = await viewer.query(api.documents.getSorted, {
        sort: "title-asc",
      });
      const ownerDocument = await asUser(t, "owner").query(
        api.documents.getById,
        { id: documentId },
      );

      expect(document).toMatchObject({ _id: documentId, accessRole: "viewer" });
      expect(list.page).toContainEqual(
        expect.objectContaining({ _id: documentId, accessRole: "viewer" }),
      );
      expect(ownerDocument).toMatchObject({ accessRole: "owner" });
    });

    it("allows editors to change content and titles but not share or delete", async () => {
      const t = convexTest(schema, modules);
      const documentId = await createDocument(t);

      await asOrganizationMember(t, "owner", "org-a").mutation(
        api.documents.setTeamShare,
        { id: documentId, role: "editor" },
      );

      const editor = asOrganizationMember(t, "editor", "org-a");
      await editor.mutation(api.documents.updateById, {
        id: documentId,
        title: "Edited by team member",
      });
      await editor.mutation(api.documents.updateContent, {
        id: documentId,
        content: { type: "doc", content: [{ type: "paragraph" }] },
      });

      await expect(
        editor.mutation(api.documents.setTeamShare, {
          id: documentId,
          role: "viewer",
        }),
      ).rejects.toThrow("Unauthorized");
      await expect(
        editor.query(api.documents.getTeamShare, { id: documentId }),
      ).rejects.toThrow("Unauthorized");
      await expect(
        editor.mutation(api.documents.removeById, { id: documentId }),
      ).rejects.toThrow("Unauthorized");
      expect(
        await editor.query(api.documents.getById, { id: documentId }),
      ).toMatchObject({ accessRole: "editor", title: "Edited by team member" });
    });

    it("denies viewers writes and rejects access from another organization", async () => {
      const t = convexTest(schema, modules);
      const documentId = await createDocument(t);

      await asOrganizationMember(t, "owner", "org-a").mutation(
        api.documents.setTeamShare,
        { id: documentId, role: "viewer" },
      );

      const viewer = asOrganizationMember(t, "viewer", "org-a");
      await expect(
        viewer.mutation(api.documents.updateById, {
          id: documentId,
          title: "Not allowed",
        }),
      ).rejects.toThrow("Unauthorized");
      await expect(
        viewer.mutation(api.documents.updateContent, {
          id: documentId,
          content: { type: "doc", content: [{ type: "paragraph" }] },
        }),
      ).rejects.toThrow("Unauthorized");
      await expect(
        viewer.mutation(api.documents.removeById, { id: documentId }),
      ).rejects.toThrow("Unauthorized");

      const otherTeam = asOrganizationMember(t, "member-b", "org-b");
      expect(
        await otherTeam.query(api.documents.getById, { id: documentId }),
      ).toBeNull();
      expect(
        (await otherTeam.query(api.documents.getSorted, { sort: "title-asc" }))
          .page,
      ).toEqual([]);
      const incompleteOrganizationClaim = t.withIdentity({
        subject: "member-c",
        issuer: "https://test.clerk.accounts.dev",
        tokenIdentifier: "https://test.clerk.accounts.dev|member-c",
        o: { id: "org-a" },
      });
      expect(
        await incompleteOrganizationClaim.query(api.documents.getById, {
          id: documentId,
        }),
      ).toBeNull();
    });

    it("does not grant access from organizationId alone or client-supplied org IDs", async () => {
      const t = convexTest(schema, modules);
      const sharedDocumentId = await createDocument(t);
      const legacyTaggedId = await t.run((ctx) =>
        ctx.db.insert("documents", {
          title: "Legacy organization tag",
          ownerId: "another-owner",
          organizationId: "org-a",
        }),
      );

      await asOrganizationMember(t, "owner", "org-a").mutation(
        api.documents.setTeamShare,
        { id: sharedDocumentId, role: "viewer" },
      );
      expect(
        await asOrganizationMember(t, "member-a", "org-a").query(
          api.documents.getById,
          { id: legacyTaggedId },
        ),
      ).toBeNull();
      await expect(
        asOrganizationMember(t, "owner", "org-a").mutation(
          api.documents.setTeamShare,
          {
          id: sharedDocumentId,
          role: "editor",
          organizationId: "org-b",
          } as never,
        ),
      ).rejects.toThrow();
    });

    it("requires authentication and an active verified organization to share", async () => {
      const t = convexTest(schema, modules);
      const documentId = await createDocument(t);

      await expect(
        t.mutation(api.documents.setTeamShare, {
          id: documentId,
          role: "viewer",
        }),
      ).rejects.toThrow("Unauthorized");
      await expect(
        asUser(t, "owner").mutation(api.documents.setTeamShare, {
          id: documentId,
          role: "viewer",
        }),
      ).rejects.toThrow("Select an active organization");
    });

    it("allows the owner to revoke a team share without an active organization", async () => {
      const t = convexTest(schema, modules);
      const documentId = await createDocument(t);

      await asOrganizationMember(t, "owner", "org-a").mutation(
        api.documents.setTeamShare,
        { id: documentId, role: "viewer" },
      );
      await asUser(t, "owner").mutation(api.documents.setTeamShare, {
        id: documentId,
        role: null,
      });

      expect(
        await asOrganizationMember(t, "member-a", "org-a").query(
          api.documents.getById,
          { id: documentId },
        ),
      ).toBeNull();
    });
  });

  it("keeps failed rename input available for retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const enteredTitle = "Important document";
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("network failure"))
      .mockResolvedValue(undefined);

    const failedResult = await saveDocumentTitle(enteredTitle, save);

    expect(failedResult).toMatchObject({ valid: false });
    expect(enteredTitle).toBe("Important document");
    expect(save).toHaveBeenCalledWith(enteredTitle);

    const retriedResult = await saveDocumentTitle(enteredTitle, save);
    expect(retriedResult).toEqual({ valid: true, title: enteredTitle });
    expect(save).toHaveBeenCalledTimes(2);
  });
});

describe("documents.removeById failures", () => {
  const createDocument = (t: ReturnType<typeof convexTest>) =>
    t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Private document",
        ownerId: "user-a",
      }),
    );

  it("rejects unauthenticated delete attempts", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);

    await expect(
      t.mutation(api.documents.removeById, { id: documentId }),
    ).rejects.toThrow("Unauthorized");
  });

  it("rejects delete attempts by non-owners", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);

    await expect(
      asUser(t, "user-b").mutation(api.documents.removeById, {
        id: documentId,
      }),
    ).rejects.toThrow("Unauthorized");
  });

  it("reports a missing document without deleting anything", async () => {
    const t = convexTest(schema, modules);
    const documentId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("documents", {
        title: "Deleted document",
        ownerId: "user-a",
      });
      await ctx.db.delete(id);
      return id;
    });

    await expect(
      asUser(t, "user-a").mutation(api.documents.removeById, {
        id: documentId,
      }),
    ).rejects.toThrow("Document not found");
  });
});

describe("document revision history", () => {
  const content = (text: string) => ({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  });

  const createDocument = (t: ReturnType<typeof convexTest>) =>
    t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Revision test",
        ownerId: "owner",
        content: content("Original"),
      }),
    );

  it("snapshots changed content at a bounded interval and restores a revision", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);
    const owner = asUser(t, "owner");

    await owner.mutation(api.documents.updateContent, {
      id: documentId,
      content: content("First edit"),
    });
    await owner.mutation(api.documents.updateContent, {
      id: documentId,
      content: content("First edit"),
    });
    await owner.mutation(api.documents.updateContent, {
      id: documentId,
      content: content("Second edit"),
    });

    const revisions = await owner.query(api.documents.listRevisions, {
      id: documentId,
    });
    expect(revisions).toHaveLength(1);
    expect(revisions?.[0]?.content).toEqual(content("Original"));

    await owner.mutation(api.documents.restoreRevision, {
      id: documentId,
      revisionId: revisions![0]!._id,
    });

    const reloaded = await owner.query(api.documents.getById, {
      id: documentId,
    });
    const afterRestoreRevisions = await owner.query(
      api.documents.listRevisions,
      { id: documentId },
    );
    expect(reloaded?.content).toEqual(content("Original"));
    expect(afterRestoreRevisions).toHaveLength(2);
    expect(afterRestoreRevisions?.[0]?.content).toEqual(content("Second edit"));
  });

  it("allows authorized members to view revisions, but only editors can restore", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);
    const owner = asOrganizationMember(t, "owner", "org-a");
    await owner.mutation(api.documents.setTeamShare, {
      id: documentId,
      role: "editor",
    });
    await owner.mutation(api.documents.updateContent, {
      id: documentId,
      content: content("Shared edit"),
    });

    const editor = asOrganizationMember(t, "editor", "org-a");
    const viewer = asOrganizationMember(t, "viewer", "org-a");
    const otherTeam = asOrganizationMember(t, "stranger", "org-b");
    const revisions = await editor.query(api.documents.listRevisions, {
      id: documentId,
    });

    expect(revisions).toHaveLength(1);
    await editor.mutation(api.documents.restoreRevision, {
      id: documentId,
      revisionId: revisions![0]!._id,
    });
    await owner.mutation(api.documents.setTeamShare, {
      id: documentId,
      role: "viewer",
    });
    expect(
      await viewer.query(api.documents.listRevisions, { id: documentId }),
    ).toHaveLength(2);
    expect(
      await otherTeam.query(api.documents.listRevisions, { id: documentId }),
    ).toBeNull();
    await expect(
      viewer.mutation(api.documents.restoreRevision, {
        id: documentId,
        revisionId: revisions![0]!._id,
      }),
    ).rejects.toThrow("Unauthorized");
    await expect(
      otherTeam.mutation(api.documents.restoreRevision, {
        id: documentId,
        revisionId: revisions![0]!._id,
      }),
    ).rejects.toThrow("Unauthorized");

    expect(
      (await editor.query(api.documents.getById, { id: documentId }))?.content,
    ).toEqual(content("Original"));
  });

  it("rejects unauthenticated, missing, foreign, and invalid revision restores", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);
    const otherDocumentId = await t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Other document",
        ownerId: "owner",
        content: content("Other"),
      }),
    );
    const owner = asUser(t, "owner");
    await owner.mutation(api.documents.updateContent, {
      id: documentId,
      content: content("Changed"),
    });
    const revisions = await owner.query(api.documents.listRevisions, {
      id: documentId,
    });
    const foreignRevisionId = await t.run((ctx) =>
      ctx.db.insert("documentRevisions", {
        documentId: otherDocumentId,
        content: content("Foreign"),
        createdAt: Date.now(),
      }),
    );

    await expect(
      t.query(api.documents.listRevisions, { id: documentId }),
    ).rejects.toThrow("Unauthorized");
    await expect(
      t.mutation(api.documents.restoreRevision, {
        id: documentId,
        revisionId: revisions![0]!._id,
      }),
    ).rejects.toThrow("Unauthorized");
    await expect(
      owner.mutation(api.documents.restoreRevision, {
        id: documentId,
        revisionId: foreignRevisionId,
      }),
    ).rejects.toThrow("Revision not found");
    await expect(
      owner.mutation(api.documents.restoreRevision, {
        id: documentId,
        revisionId: revisions![0]!._id,
      }),
    ).resolves.toBeNull();
  });

  it("rejects a revision whose stored image reference is missing", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);
    const revisionId = await t.run((ctx) =>
      ctx.db.insert("documentRevisions", {
        documentId,
        content: {
          type: "doc",
          content: [
            {
              type: "image",
              attrs: { src: "/api/images/missing", assetId: "missing" },
            },
          ],
        },
        createdAt: Date.now(),
      }),
    );

    await expect(
      asUser(t, "owner").mutation(api.documents.restoreRevision, {
        id: documentId,
        revisionId,
      }),
    ).rejects.toThrow("Image reference is invalid or unavailable.");
    expect(
      (await asUser(t, "owner").query(api.documents.getById, {
        id: documentId,
      }))?.content,
    ).toEqual(content("Original"));
  });
});

describe("document lifecycle", () => {
  const content = (text: string) => ({
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text }] }],
  });

  const createDocument = (t: ReturnType<typeof convexTest>) =>
    t.run((ctx) =>
      ctx.db.insert("documents", {
        title: "Lifecycle test",
        ownerId: "owner",
        content: content("Original"),
      }),
    );

  it("archives, trashes, restores, and filters owner lists without exposing inactive docs to teams", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);
    const owner = asOrganizationMember(t, "owner", "org-a");
    await owner.mutation(api.documents.setTeamShare, {
      id: documentId,
      role: "viewer",
    });

    await owner.mutation(api.documents.setLifecycleStatus, {
      id: documentId,
      status: "archived",
    });
    expect(
      (await owner.query(api.documents.getSorted, { sort: "title-asc" }))
        .page,
    ).toHaveLength(0);
    expect(
      (
        await owner.query(api.documents.getSorted, {
          sort: "title-asc",
          lifecycle: "archived",
        })
      ).page,
    ).toHaveLength(1);

    const member = asOrganizationMember(t, "member", "org-a");
    expect(
      await member.query(api.documents.getById, { id: documentId }),
    ).toBeNull();
    await expect(
      owner.mutation(api.documents.updateContent, {
        id: documentId,
        content: content("Archived edit"),
      }),
    ).rejects.toThrow("Document is not active");

    await owner.mutation(api.documents.setLifecycleStatus, {
      id: documentId,
      status: "trashed",
    });
    expect(
      (
        await owner.query(api.documents.getSorted, {
          sort: "title-asc",
          lifecycle: "trashed",
        })
      ).page,
    ).toHaveLength(1);
    await expect(
      owner.mutation(api.documents.setLifecycleStatus, {
        id: documentId,
        status: "archived",
      }),
    ).rejects.toThrow("Restore the document before changing its state");

    await owner.mutation(api.documents.setLifecycleStatus, {
      id: documentId,
      status: "active",
    });
    expect(
      await member.query(api.documents.getById, { id: documentId }),
    ).toMatchObject({ accessRole: "viewer", lifecycleStatus: "active" });
  });

  it("restricts lifecycle transitions and permanent deletion to document owners", async () => {
    const t = convexTest(schema, modules);
    const documentId = await createDocument(t);
    const owner = asOrganizationMember(t, "owner", "org-a");
    await owner.mutation(api.documents.setTeamShare, {
      id: documentId,
      role: "editor",
    });
    const editor = asOrganizationMember(t, "editor", "org-a");
    const stranger = asOrganizationMember(t, "stranger", "org-b");

    await expect(
      editor.mutation(api.documents.setLifecycleStatus, {
        id: documentId,
        status: "trashed",
      }),
    ).rejects.toThrow("Unauthorized");
    await owner.mutation(api.documents.setTeamShare, {
      id: documentId,
      role: "viewer",
    });
    await expect(
      asOrganizationMember(t, "viewer", "org-a").mutation(
        api.documents.setLifecycleStatus,
        { id: documentId, status: "archived" },
      ),
    ).rejects.toThrow("Unauthorized");
    await expect(
      stranger.mutation(api.documents.setLifecycleStatus, {
        id: documentId,
        status: "trashed",
      }),
    ).rejects.toThrow("Unauthorized");
    await expect(
      editor.mutation(api.documents.removeById, { id: documentId }),
    ).rejects.toThrow("Unauthorized");
    await expect(
      owner.mutation(api.documents.removeById, { id: documentId }),
    ).rejects.toThrow("Move the document to trash first");
    await expect(
      t.mutation(api.documents.setLifecycleStatus, {
        id: documentId,
        status: "archived",
      }),
    ).rejects.toThrow("Unauthorized");

    await owner.mutation(api.documents.setLifecycleStatus, {
      id: documentId,
      status: "trashed",
    });
    await t.run((ctx) =>
      ctx.db.insert("documentRevisions", {
        documentId,
        content: content("Historical"),
        createdAt: Date.now(),
      }),
    );
    await owner.mutation(api.documents.removeById, { id: documentId });
    expect(
      await owner.query(api.documents.getById, { id: documentId }),
    ).toBeNull();
    expect(
      await t.run((ctx) =>
        ctx.db
          .query("documentRevisions")
          .withIndex("by_document_created_at", (q) =>
            q.eq("documentId", documentId),
          )
          .collect(),
      ),
    ).toHaveLength(0);
  });
});
