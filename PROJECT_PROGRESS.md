# PROJECT_PROGRESS

**Project:** Dossier  
**Last updated:** 2026-12-06
**Overall status:** P0 and P1 complete; P2-01 is blocked on authenticated visual verification; P2-02, P2-03, and P2-06 complete; P2-04 is blocked on Clerk configuration verification; P2-05 not started

| Priority | Status |
|---|---|
| P0 | COMPLETE |
| P1 | COMPLETE |
| P2 | BLOCKED |
| P3 | NOT STARTED |

## Progress legend

- `NOT STARTED`
- `IN PROGRESS`
- `BLOCKED`
- `VERIFYING`
- `COMPLETE`

## Baseline

- Functional completion estimate: approximately 35–40% — engineering estimate, not measured.
- Production-readiness estimate: approximately 15–20% — engineering estimate, not measured.
- Known P0 baseline:
  - Document listing is owner-scoped in Convex (P0-02 complete).
  - Editor route retrieves and authorizes a document before mounting (P0-03 complete).
  - Editor content is autosaved through a serialized, debounced owner-only save pipeline (P0-05 complete).
  - Lint/build pass with existing non-blocking warnings.
  - Document title search uses the owner-filtered `search_title` index (P1-01 complete).
  - P2-04 implements role-based team sharing from signed Clerk active-organization claims; sharing fails closed without complete claims. The configured Clerk instance has not yet been verified to provide them.

## P0 tasks

| ID | Task | Status | Depends on | Primary files | Verification | Notes |
|---|---|---|---|---|---|---|
| P0-01 | Restore lint/build baseline | COMPLETE | None | `src/components/rename-dialog.tsx`; `src/components/ui/carousel.tsx` | `npm run lint`; `npx tsc --noEmit`; `npm run build` | Fixed set-state-in-effect violations. Both lint and build now pass; lint has warnings only. |
| P0-07 | Establish automated testing infrastructure | COMPLETE | P0-01 | `package.json`; `package-lock.json`; `src/constants/templates.test.ts` | `npm test`; lint/build/codegen | Vitest 3.2.4 is installed and one template infrastructure test passes. |
| P0-02 | Secure document listing | COMPLETE | P0-01; P0-07 | `convex/documents.ts`; `convex/documents.test.ts` | `npm test`; `npm run lint`; `npx tsc --noEmit`; `npm run build` | Query requires authenticated identity and paginates through `by_owner_id`; organization ID grants no access. |
| P0-03 | Secure get-by-ID | COMPLETE | P0-02; P0-07 | `convex/documents.ts`; `convex/documents.test.ts`; `src/app/documents/[documentid]/page.tsx`; `document-page-client.tsx` | Owner/missing/non-owner/unauthenticated/organization-ID/invalid-ID tests; lint/tsc/test/build | Returns `null` for missing or non-owner documents; editor renders only after authorized retrieval. |
| P0-04 | Establish canonical TipTap JSON persistence | COMPLETE | P0-02; P0-03; P0-07 | Convex schema/functions; editor/page/navbar | Create/edit/reload/authorization tests; lint/build | TipTap JSON is canonical; legacy content is preserved and safely ignored by the editor; template JSON is implemented under P1-02. |
| P0-05 | Implement autosave/save status | COMPLETE | P0-03; P0-04; P0-07 | Editor/navbar/document input; Convex content mutation | Debounce/serialization/failure/retry/hydration/reload tests; lint/tsc/test/build | 900ms debounce; serialized/coalesced writes; visible status and retry; manual Save shares the same pipeline. |
| P0-06 | Connect editor title | COMPLETE | P0-02/P0-03; P0-01 | Document input/navbar/page; rename dialog; Convex mutation | Rename/load/authorization/validation/failure tests; lint/tsc/test/build | Displays the authorized document title and supports validated owner-only rename with inline failure handling. |

## P1 tasks

| ID | Task | Status | Depends on | Primary files | Verification | Notes |
|---|---|---|---|---|---|---|
| P1-01 | Document search | COMPLETE | P0-02 | Search input/page/hook; `convex/documents.ts`; schema | Matching/partial/empty/owner/auth/pagination tests; lint/tsc/test/build | Nuqs-driven search is debounced; the existing search index provides case-insensitive prefix matching, filtered only by authenticated owner. |
| P1-02 | Template initial content | COMPLETE | P0-04; P0-07; P1-06 | `src/constants/templates.ts`; template gallery; Convex create mutation/schema | Template content/create/reload/idempotency/asset tests; lint/tsc/test/build | Templates provide canonical TipTap JSON; retries reuse an owner-scoped creation key; asset typo fixed. |
| P1-03 | Mutation/route error handling | COMPLETE | P0-02 through P0-06 | Home/editor/dialog components; Convex functions | Failure/retry/pending/input/auth/query tests; lint/tsc/test/build | Generic recoverable errors; dialogs stay open while pending; sensitive server details are not displayed. |
| P1-04 | Complete menus/placeholders | COMPLETE | P0-03 through P0-06 | Editor navbar/toolbar; menu action helpers/tests; templates | 5 focused handler tests; lint/tsc/test/build/diff | Wired supported actions; removed inert search/sort controls and explicitly disabled out-of-scope features. |
| P1-05 | Real image storage | COMPLETE | P0-04 | Editor/toolbar; Convex schema/HTTP actions; private image route | Upload/reload/type/size/authorization/reference tests; lint/tsc/test/build/diff | Convex storage is accessed through authenticated endpoints; only opaque image asset IDs are persisted, never storage IDs or public storage URLs. |
| P1-06 | Input validation | COMPLETE | P0-04; P0-06 | Convex mutations; shared content/title validators; editor inputs | Boundary/invalid payload/authorization tests; lint/tsc/test/build | Enforce 120-character titles, 512 KiB TipTap JSON, bounded search terms, and safe TipTap structure/attributes. |
| P1-07 | Sorting/list states | COMPLETE | P0-02; P1-01 | Home page/table; Convex list query/schema/title/content mutations | Sorting/search/pagination/owner/timestamp tests; lint/tsc/test/build | Backend keyset pages sort by title or modification time with document-ID tie ordering; list distinguishes initial/empty/search/error/loading-more/end states. |

## P2 tasks

| ID | Task | Status | Depends on | Primary files | Verification | Notes |
|---|---|---|---|---|---|---|
| P2-01 | Responsive editor layout | BLOCKED | P0-04; P0-05 | Editor/ruler/toolbar/navbar/page | Lint/tsc/test/build pass; editor viewport check blocked by authentication | Implementation is in place; authenticated desktop/tablet/mobile visual validation remains. Print styles retained. |
| P2-02 | Accessibility | COMPLETE | P1-03; P1-04 | Home/editor, toolbar/ruler, dialogs, shared UI primitives | Lint/tsc/test/build/diff pass; targeted color contrast checks | Named controls; keyboard menu/ruler operation; dialog focus return; high-contrast focus rings. Manual screen-reader testing remains unavailable without an authenticated session. |
| P2-03 | Remove dead code | COMPLETE | P0-01; P1-04 | Home document row/navbar; editor; font-size extension | Lint/tsc/test/build/diff pass | Removed unused imports only; retained uncertain public routes/assets, reusable UI exports, and generated files. |
| P2-04 | Team sharing and ACL | BLOCKED | P0/P1 core; P1-06 | Convex schema/functions/auth; home/editor UI | Owner/member/non-member, role, unauthenticated, forged-claim, cross-team, and image ACL tests; full lint/tsc/test/build | Server authorizes only from signed Clerk active-organization ID+role claims; requires Clerk Organizations and those claims in the Convex token. Instance configuration is unverified. One organization per document. |
| P2-05 | Revision history and document lifecycle | COMPLETE | P0-02 through P0-05; P2-04 for teams | Convex schema/functions; home/editor/list UI | Snapshot/restore/lifecycle/owner-role/cross-team/image tests; lint/tsc/test/build/diff | Five-minute edit snapshot cap; last 100 revisions shown. Shared access still depends on the unverified Clerk claims noted under P2-04. |
| P2-06 | Logging/monitoring | COMPLETE | P0/P1 core | `convex/http.ts`; image route; frontend error handlers; shared logger | Privacy-safe logger tests; lint/tsc/test/build/diff | Caught failures log operation, opaque correlation ID, and generic error type only. Expected Convex errors/cancelled uploads are excluded; Convex platform logs handle uncaught functions. |

## P3 tasks

| ID | Task | Status | Depends on | Primary files | Verification | Notes |
|---|---|---|---|---|---|---|
| P3-01 | Realtime collaboration | NOT STARTED | P0-03/P0-04/P0-05; P2-04 | Editor/provider/Convex/new modules | Multi-session/reconnect tests | Choose conflict strategy. |
| P3-02 | Comments | NOT STARTED | P0-04; P2-04 | Navbar/toolbar/schema/functions/new UI | Thread/ACL tests | Range anchoring defined. |
| P3-03 | Drawing | NOT STARTED | P0-04; P1-05 | Navbar/editor/schema/functions/new UI | Persist/view/ACL tests | Storage strategy required. |
| P3-04 | CI/CD/deployment | NOT STARTED | P0/P1/P2 core; P0-07 | Workflows/package/deployment config | CI smoke/preview/prod deploy | Separate secrets/environment. |

## Execution order

1. P0-01 — restore lint/build.
2. P0-07 — establish automated testing infrastructure.
3. P0-02 — secure list and write owner/non-owner/unauthenticated tests alongside it.
4. P0-03 — secure get-by-ID and write authorization tests alongside it.
5. P0-04 — establish canonical TipTap JSON persistence.
6. P0-05 — autosave with revision ordering, failure/retry, hydration protection, and reload verification.
7. P0-06 — connect title.
8. P1-01 — search.
9. P1-03 — mutation/route errors.
10. P1-06 — title/content/input validation.
11. P1-02 — template TipTap JSON/content and asset correction.
12. P1-04 — menus/placeholders.
13. P1-05 — real image storage.
14. P1-07 — sorting/list states.
15. P2-01 — responsive layout.
16. P2-02 — accessibility.
17. P2-03 — dead code.
18. P2-06 — monitoring.
19. P2-04 — team sharing ACL.
20. P2-05 — revision/lifecycle.
21. P3-04 — CI/CD after core gates.
22. P3-01 — collaboration.
23. P3-02 — comments.
24. P3-03 — drawing.

## Dependency gate

The following gates must pass before implementation proceeds to the next batch:

### Gate G1: Build and security

- P0-01 complete.
- P0-07 complete.
- P0-02 complete.
- P0-03 complete.
- No cross-user document read is possible.
- Owner/non-owner/unauthenticated/organization-ID-only tests pass alongside P0-02/P0-03.

### Gate G2: Core editor

- P0-04 complete.
- P0-05 complete.
- P0-06 complete.
- Document content survives reload and autosave can be verified.

### Gate G3: Testability

- P0-07 remains complete and is consumed during every P0 task.
- Core P0 authorization, persistence, and autosave behavior has automated tests.
- `npm run lint`, `npm test`, and `npm run build` have documented pass commands.

### Gate G4: Essential product workflows

- P1-01 through P1-07 complete or explicitly removed.
- Search, templates, images, validation, menus, and mutation errors are verified.

### Gate G5: Production baseline

- P2-01 final visual verification, P2-02, P2-03, P2-04, and P2-06 must be complete.
- P2-04 has explicit membership and role authorization.
- P2-05 may remain incomplete for initial MVP.
- CI/deployment smoke testing passes.

## Verification commands

Run in this order during implementation batches:

```powershell
npm run lint
npm test
npm run build
npx convex codegen
npx convex dev
```

`npx convex dev` is interactive/runtime verification and is not a final CI command unless run in an automated/test environment.

## Batch 1 actual verification results

Completed on 2026-12-04:

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 27 existing unused-code/unused-import warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 1 test file, 1 test passed. |
| `npm run build` | PASS — compiled, type/lint validation completed, and 6 static/dynamic routes generated. |

### P0-01 root causes and fixes

- `RenameDialog` synchronized state by calling `setTitle(initialTitle)` from an effect. The fix replaces the effect-driven reset with a keyed content component that initializes state from `initialTitle` only when the dialog opens.
- `Carousel` called `onSelect(api)` synchronously inside an effect. The fix subscribes to Embla events and initializes carousel state in a separate animation-frame callback, keeping external state updates out of the effect body.

### P0-07 test infrastructure

- Vitest `3.2.4` was added as the test runner.
- `npm test` executes `vitest run`.
- `src/constants/templates.test.ts` verifies that template entries are usable, have unique IDs, have valid image paths, and include the blank document template.

### Batch 1 result

**COMPLETE.** P0-01 and P0-07 meet their acceptance criteria. This batch does not change Convex authorization, document schema, editor persistence, or autosave behavior.

## P0-02 actual implementation and verification

Completed on 2026-12-04:

- `convex/documents.get` now calls `ctx.auth.getUserIdentity()` and throws `ConvexError("Unauthorized")` when no identity is present.
- The query filters using the existing `by_owner_id` index and the trusted `user.subject` from Convex auth. No frontend-provided owner ID is accepted.
- Existing pagination arguments and result shape are preserved.
- `convex/schema.ts` and dashboard query call sites were not changed.
- `organizationId` remains non-authoritative; no team membership or sharing behavior was added.
- Added Convex function tests for owner-only results, unauthenticated rejection, organization-tagged foreign documents, empty lists, and pagination without cross-owner leakage.
- Test dependencies added: `convex-test@0.0.70` (peer-compatible with the existing Convex 1.43 dependency) and `@edge-runtime/vm@4.0.1`. Existing Vitest infrastructure is reused.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 27 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 2 test files, 6 tests passed (5 new Convex query tests). |
| `npm run build` | PASS — production build and route generation completed. |

**P0-02 status: COMPLETE.** Authorization is enforced by the Convex query, and all required security, empty-list, and pagination tests pass.

## P0-03 actual implementation and verification

Completed on 2026-12-04:

- Added `documents.getById`, which authenticates through `ctx.auth.getUserIdentity()` and derives ownership from `user.subject`.
- The query returns the document only to its owner. Missing and non-owner IDs both return `null`, avoiding a document-existence oracle. `organizationId` is not considered.
- Convex's `v.id("documents")` argument validator rejects invalid IDs before the handler returns any document data.
- The editor route now passes its route ID into a client query gate. It renders a loader while fetching, a generic unavailable state for missing/unauthorized documents, and a generic error state for invalid IDs/query failures.
- `Navbar`, `Toolbar`, and `Editor` are not mounted until the query returns an authorized document.
- Added six `getById` tests: owner retrieval, non-owner denial, unauthenticated rejection, missing document, organization-tagged non-owner, and invalid ID.
- No schema changes, persistence, autosave, or sharing were added.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; existing unused-code warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 2 test files, 12 tests passed (6 retrieval tests). |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

**P0-03 status: COMPLETE.**

## P0-04 actual implementation and verification

Completed on 2026-12-04:

- Added a canonical `content` field to the documents schema as optional TipTap JSON while retaining `initialContent` unchanged for legacy document compatibility.
- Updated document creation to store a canonical blank TipTap document or the provided valid TipTap JSON; the deprecated `initialContent` creation argument is no longer persisted.
- Added authenticated `documents.updateContent` mutation validation and owner enforcement with `ctx.auth.getUserIdentity()` and `document.ownerId`.
- Updated the authorized document page to pass retrieved JSON into TipTap only after `getById` succeeds.
- Added an explicit Save document menu action that calls the content mutation; no autosave or save-status behavior was added.
- Added content creation, update/reload, owner retrieval, non-owner denial, unauthenticated access, legacy/missing-content, and invalid-payload tests.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; existing unused-code warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 2 test files, 19 tests passed (7 P0-04 content tests). |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

**P0-04 status: COMPLETE.**

## P0-05 actual implementation and verification

Completed on 2026-12-04:

- Added a 900ms debounced autosave controller that compares canonical JSON to avoid unchanged writes.
- Serialized mutation requests and coalesced edits made in flight so the latest content is persisted after the active request.
- Preserved failed content, exposed `Save failed` with a retry action, and used the same controller for manual Save.
- Prevented hydration saves by seeding the controller with the loaded document JSON; pending content is flushed on editor unmount/document switch.
- Kept Convex ownership validation unchanged.
- Added focused tests for debounce, hydration, coalescing, in-flight ordering, failure/retry, manual Save, unmount flush, and reload of latest content.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 25 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 3 test files, 27 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |
| Standalone runtime validation | PASS — lint, TypeScript, tests (27/27), build, and home-route HTTP probe. |

**P0-05 status: COMPLETE.**

## P0-06 actual implementation and verification

Completed on 2026-12-05:

- The editor page passes the authorized document title into the navbar, and the document input displays it instead of a hardcoded placeholder.
- The displayed title opens the rename dialog; the navbar Rename menu item uses the same dialog.
- Reused the authenticated owner-only `updateById` mutation, adding server-side trimming and rejection of empty, over-120-character, and control-character titles. Document creation applies the same validation when a title is supplied.
- The rename dialog preserves entered text on validation or mutation failure, displays an error, prevents closing while a request is pending, and updates the header immediately on success.
- Added mutation and helper tests for title retrieval, trimmed rename/reload, non-owner and unauthenticated denial, invalid input, and failed rename input preservation.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 25 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 3 test files, 34 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

**P0-06 status: COMPLETE.**

## P1-01 actual implementation and verification

Completed on 2026-12-05:

- Connected the search input directly to the existing Nuqs `search` parameter; clearing it restores the owner-scoped paginated list.
- Debounced the search term by 350ms before querying Convex.
- Extended `documents.get` to use the existing `search_title` index for non-empty terms and paginate ranked results; empty terms retain the `by_owner_id` listing path.
- Convex full-text search supports case-insensitive matching and prefix matching for the final search term. The query filters by authenticated `user.subject`; neither frontend owner ID nor `organizationId` is trusted for access.
- Added a scoped error boundary for document query failures so the dashboard header and templates remain available.
- Added tests for exact/case-insensitive match, prefix match, empty results, clearing search, owner/organization isolation, unauthenticated access, and search pagination. No schema or dependency changes were needed.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 25 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 3 test files, 41 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors (Git reports the existing LF-to-CRLF conversion notice for the home page). |

**P1-01 status: COMPLETE.**

## P1-02 actual implementation and verification

Completed on 2026-12-05:

- Added canonical TipTap JSON starters matching the seven existing template previews, including the blank document, proposals, business letter, resume, cover letter, and letter.
- Template selection now sends its title and JSON content through the existing authenticated `documents.create` mutation, which applies the shared title/content validation.
- Added an owner-scoped creation key and index. Retry attempts reuse the original key, so a committed creation whose response failed returns the original document ID instead of inserting a duplicate.
- Corrected the “Buisness Letter” entry to “Business Letter” and `/business-letter.svg`; tests verify every template asset exists.
- Added tests for valid template JSON, every template’s create-and-reload content, blank document behavior, invalid content rejection, unauthorized creation, and duplicate-safe retry.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 25 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 5 test files, 75 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

**P1-02 status: COMPLETE.**

## P1-03 actual implementation and verification

Completed on 2026-12-05:

- Template creation failures now show a safe message and retry the selected template.
- Delete and rename dialogs remain open while pending, prevent dismissal during the mutation, and retain their state on failure; deletion can be retried.
- Content-save failures already report `Save failed` and retain content for retry; search and document-route query boundaries now show safe errors with retry.
- Loading, missing/unauthorized, and unexpected route states remain distinct without exposing Convex error details.
- Audited document mutations and queries; existing server-side ownership checks remain unchanged.
- Added mutation helper tests for pending/success/failure/retry and deletion mutation failure/authorization tests. Existing tests cover rename input preservation, autosave retry, and unauthorized/query errors.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 25 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 4 test files, 46 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |
| Standalone runtime validation | BLOCKED — setup failed before assertions: npm could not unlink the existing `lightningcss` native binary (`EPERM`). The five requested checks above passed independently. |

**P1-03 status: COMPLETE.**

## P1-04 actual implementation and verification

Completed on 2026-12-05:

- Audited editor File (save/download/print/new/rename/remove), Edit (undo/redo/cut/copy/paste), Insert (image URL/table/link/comment/drawing), and Format (text styles/headings/lists/alignment/Paint Format/Clear Formatting) menus.
- Audited toolbar undo/redo/print/spellcheck, text formatting, checklist, remove-formatting, font family/size, colors, link/image insertion, alignment, and line spacing. Audited home search, pagination, template creation, and document Rename/Remove/Open in New Tab; these home controls already had meaningful behavior and were unchanged.
- New Document creates the existing canonical blank template through the authenticated, validated, owner-scoped idempotent Convex mutation. Remove opens the shared confirmation dialog. Heading, paragraph, list, and clear-formatting entries now invoke editor commands.
- Cut/Copy/Paste now use the browser clipboard as plain text; cut deletes only after the clipboard write succeeds. Clipboard failures show safe feedback. Toolbar controls now have accessible names and correct active/disabled states; spellcheck reflects and toggles its state.
- Removed inert editor-local Search and Sort toolbar buttons. At P1-04 completion, Comment, Drawing, Paint Format, and file-image Upload were disabled “Coming soon” items; P1-05 subsequently made Upload functional. Removed the misleading PDF export entry (it only opened Print); Print remains available. URL-based image insertion remains functional.
- Added five focused tests for blank-document creation arguments, formatting commands, clipboard copy/cut/paste, empty paste, and preserving selection on clipboard failure. No image storage, sorting, sharing, or collaboration was added.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 11 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 6 test files, 80 tests passed. |
| `npm run build` | PASS — production build and route generation completed; existing lint warnings remain. |
| `git diff --check` | PASS — no whitespace errors. |
| Standalone runtime validation | BLOCKED — setup failed before assertions: npm could not unlink the existing `lightningcss` native binary (`EPERM`). All five requested checks passed independently. |

Remaining explicit placeholders: Comment, Drawing, and Paint Format. These remain marked disabled/Coming soon.

**P1-04 status: COMPLETE.**

## P1-06 actual implementation and verification

Completed on 2026-12-05:

- Audited all document mutations and the owner-filtered search query. Server-side identity and owner checks remain in place; content authorization now occurs before content validation.
- Shared title validation enforces trimmed, non-empty titles up to 120 characters for create and rename; the rename input uses the same limit.
- Added canonical TipTap JSON validation: maximum serialized UTF-8 payload of 512 KiB, at most 10,000 nodes/marks and depth 100, known editor node/mark and attribute shapes, and safe link/image protocols. Invalid content is rejected before create/update persistence.
- New document creation rejects legacy HTML `initialContent`; existing stored legacy fields are unchanged and retrievable.
- Search terms are capped at 120 characters on the server and input. Editor autosave runs the same content validation before sending; oversized edits remain unsaved with a clear message and can be saved after reducing the content. Debounce and serialized save behavior are unchanged.
- Added tests for exact and over-limit title/content values, node-count and nesting limits, empty/malformed/unexpected content, unsafe links, legacy content compatibility, autosave feedback/recovery, and existing unauthorized cases. No P1-06 blockers remain.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 25 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 5 test files, 65 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

**P1-06 status: COMPLETE.**

## P1-05 actual implementation and verification

Completed on 2026-12-05:

- Added authenticated Convex HTTP upload and image-read endpoints backed by Convex file storage. Upload authorization uses the verified Clerk identity and checks the target document owner; server-side streaming enforces a 5 MiB limit, supported MIME types, and matching JPEG/PNG/WebP/GIF file signatures.
- Canonical TipTap JSON stores an opaque image asset ID and the same-origin authenticated image route. Raw Convex storage IDs remain server-side; no Convex `getUrl()` public URL is generated or returned. Image reads check the authenticated owner and asset/document association before returning bytes, with private/no-store caching.
- Enabled toolbar image uploads with byte progress, cancellation, validation errors, success feedback, and retry by reselecting. Existing external URL insertion remains supported; temporary `blob:` references and forged internal image URLs are rejected by content validation.
- Content saves verify that each uploaded-image reference belongs to the current document and is still present in storage. Removing a document deletes its registered files only when no other asset record references the storage ID. Removed images can remain orphaned until document removal; there is no revision-history or scheduled orphan-cleanup system.
- Added tests for authenticated upload/persistence/reload/read, unsupported and oversized files, malformed uploads and retry, unauthorized access, missing/forged references, external URLs, and content validation.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 11 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 8 test files, 97 tests passed. |
| `npm run build` | PASS — production build and authenticated image route generated; existing lint warnings remain. |
| `git diff --check` | PASS — no whitespace errors. |

Deployment note: deployments using a nonstandard Convex URL host must configure `NEXT_PUBLIC_CONVEX_SITE_URL` (and `CONVEX_SITE_URL` for the server route).

**P1-05 status: COMPLETE.**

## P1-07 actual implementation and verification

Completed on 2026-12-05:

- Added title A–Z/Z–A and last-modified newest/oldest controls. The authenticated Convex list query preserves existing title search and sorts matching owner documents before returning stable keyset pages, with document ID as the tie-breaker.
- New documents receive a server-generated `updatedAt`; owner-authorized rename and content-save mutations advance it monotonically. Existing documents without the optional timestamp sort using their creation time until modified.
- Added distinct initial loading, empty-list, no-search-results, recoverable query-error/retry, load-more progress, and end-of-list UI states. Search/sort changes restart pagination; loaded pages are appended without duplicate IDs.
- Added focused tests for all sort directions, sorted search pagination, owner isolation, invalid cursors, and timestamps on title/content updates.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 10 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 8 test files, 101 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

Limitation: sorted pagination currently collects the authenticated user's matching list before sorting and slicing it. This preserves correct sorting and stable cursors across search, but very large document collections may need a denormalized indexed list or migration to avoid full-list scans.

**P1-07 status: COMPLETE.**

## P2-01 responsive editor layout

Implementation completed on 2026-12-06:

- The editor page and sheet now fit the viewport on narrow screens while retaining its 816px desktop width and existing print dimensions. Page padding scales down responsively.
- The navbar and formatting toolbar keep all controls available through touch-scrollable rows; menus and the image URL dialog are constrained to the viewport.
- The ruler scales to the available document width and supports touch pointer dragging. Header height and document offset adapt to smaller viewports while retaining the previous desktop header sizing and print hiding.

Changed files: `src/app/documents/[documentid]/editor.tsx`, `src/app/documents/[documentid]/document-page-client.tsx`, `src/app/documents/[documentid]/navbar.tsx`, `src/app/documents/[documentid]/toolbar.tsx`, and `src/app/documents/[documentid]/ruler.tsx`.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 10 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 8 test files, 101 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

The shared browser opened `/documents/responsive-check` and showed the Clerk “Sign in to Dossier” page, so the document editor and its controls were not accessible. No editor visual verification is claimed. To complete the requested check, an authenticated Clerk session for an account that owns or is authorized to open a Dossier document is needed in the shared browser, along with that document's route/ID. Then inspect 1440px, 768px, and 375px, including overflow, toolbar scrolling, navbar, ruler, menus, dialogs, and touch interaction. P2-01 remains blocked until that access is available.

## P2-02 accessibility

Completed on 2026-12-06:

- Added accessible names to search controls, document actions, template creation buttons, carousel/slide regions, and the document editor. Document titles are keyboard-accessible links; the formatting ruler markers now expose slider names/values and support arrow, Page Up/Down, Home, and End keys.
- Replaced interactive native buttons inside ARIA menu popups with menu item, checkbox, and radio primitives. Link and color controls now use labeled, focus-managed dialogs instead of embedding form controls in menu roles.
- Added return-focus handling to rename/remove dialogs, labels and error descriptions to rename input, and live/busy announcements for loading and creation states.
- Strengthened visible keyboard focus indicators on shared buttons, inputs, menus, editor and toolbar controls.
- Verified key small-text contrast on the gray `#F1F3F4` surface: changed ruler labels from neutral-500 (4.26:1) to neutral-700 (9.32:1), and template errors from red-600 (4.34:1) to red-700 (5.81:1). The blue-600 focus indicator is 4.64:1 on that surface.

Changed files: `src/app/(home)/document-menu.tsx`, `src/app/(home)/document-row.tsx`, `src/app/(home)/documents.table.tsx`, `src/app/(home)/navbar.tsx`, `src/app/(home)/search-input.tsx`, `src/app/(home)/templates-gallery.tsx`, `src/app/documents/[documentid]/document-input.tsx`, `src/app/documents/[documentid]/editor.tsx`, `src/app/documents/[documentid]/navbar.tsx`, `src/app/documents/[documentid]/ruler.tsx`, `src/app/documents/[documentid]/toolbar.tsx`, `src/components/fullscreen-loader.tsx`, `src/components/remove-dialog.tsx`, `src/components/rename-dialog.tsx`, `src/components/ui/button.tsx`, `src/components/ui/dialog.tsx`, `src/components/ui/dropdown-menu.tsx`, `src/components/ui/input.tsx`, and `src/components/ui/menubar.tsx`.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 10 existing warnings remain. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 8 test files, 101 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

Limitation: manual screen-reader testing was not available; the shared browser session is at the Clerk sign-in page. No automated accessibility test dependency was added.

## P2-03 dead-code cleanup

Completed on 2026-12-06:

- Removed unused imports `Circle`, `MoreVertical`, and `Button` from the home document row; `UserProfile` from the home navbar; and `Heading` from the editor.
- Removed the unused `FontSize` import and redundant side-effect import of `@tiptap/extension-text-style` from the custom font-size extension. The editor still imports and registers its required text-style extensions directly.
- No components, functions, hooks, constants, styles, or public exports were deleted; reference checks did not prove any of those safe to remove.

Changed files: `src/app/(home)/document-row.tsx`, `src/app/(home)/navbar.tsx`, `src/app/documents/[documentid]/editor.tsx`, and `src/extensions/font-size.ts`.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 4 remaining warnings are unused eslint-disable directives in generated Convex files. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 8 test files, 101 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

Uncertain candidates left untouched: the `/documents` placeholder is a Next.js route entrypoint; `public/file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, and `window.svg` have no local references but remain public URLs that external callers could use; design-token styles and shared UI primitive exports remain potential public/reusable APIs. Generated Convex files were not edited.

## P2-06 logging and monitoring

Completed on 2026-12-06:

- Added a shared structured logger for unexpected frontend and caught server failures. Events contain only a fixed operation name, UUID correlation ID, and generic error type; messages, stacks, credentials, document/image content, IDs, and user data are not logged.
- Expected `ConvexError` validation/authorization failures and user-cancelled image uploads are not logged. Uncaught Convex function failures continue to use Convex platform logs rather than duplicate explicit server logging.
- Image upload correlation IDs are sent from the browser to the Convex HTTP endpoint and returned in response headers. Private image proxy failures also log a correlation ID.
- Instrumented document creation, deletion, rename, load/list, autosave, and image upload/proxy failure paths while preserving the existing user-facing recovery behavior.
- No monitoring vendor or dependency was added. Frontend events go to the browser console; aggregation/alerting is not configured. Convex query/mutation correlation remains managed by the platform.

Changed files: `convex/http.ts`, `src/app/api/images/[assetId]/route.ts`, `src/app/lib/error-logging.ts`, `src/app/lib/error-logging.test.ts`, `src/app/lib/document-title.ts`, `src/app/lib/run-mutation.ts`, `src/app/lib/run-mutation.test.ts`, `src/app/documents/[documentid]/document-autosave.ts`, `src/app/documents/[documentid]/document-autosave.test.ts`, `src/app/documents/[documentid]/document-page-client.tsx`, `src/app/documents/[documentid]/navbar.tsx`, `src/app/documents/[documentid]/toolbar.tsx`, `src/app/(home)/page.tsx`, `src/app/(home)/templates-gallery.tsx`, `src/components/remove-dialog.tsx`, and `convex/documents.test.ts`.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 4 warnings remain in generated Convex files. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 9 test files, 104 tests passed, including privacy and expected-error logging tests. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

## P2-04 team sharing and access control

Implemented on 2026-12-06. Status remains BLOCKED pending verification of the deployed Clerk configuration:

- Documents can be shared with the owner's verified active Clerk organization as `editor` or `viewer`; owners retain full control. Editors can rename/edit content/upload images, viewers can read documents/images, and only owners can revoke sharing or delete documents.
- Convex derives organization ID and role only from signed Clerk identity claims (`o.id`/`o.rol`, with legacy `org_id`/`org_role` support). Client-supplied organization IDs/roles are ignored; missing or incomplete claims fail closed. `organizationId` without a valid role and matching verified organization grants no access.
- Enforced access on document listing, load, rename, content updates, deletion, share management, and private image upload/serve. Unshared documents remain owner-only. One organization can be assigned per document at a time.
- Added owner-controlled sharing UI and Clerk organization switching. Viewer editor mode is read-only and hides editing controls.
- The Clerk dashboard and issued Convex token were not available to inspect. Enable Clerk Organizations and confirm the Convex token includes active organization ID and role claims before relying on sharing in production. Until confirmed, team members without those claims will be denied access; do not infer membership from `organizationId`.

Changed files: `convex/auth.config.ts`, `convex/documents.ts`, `convex/documents.test.ts`, `convex/http.ts`, `convex/images.ts`, `convex/images.test.ts`, `convex/schema.ts`, `convex/lib/organization-claims.ts`, `src/app/lib/document-access.ts`, `src/components/share-dialog.tsx`, `src/app/(home)/navbar.tsx`, `src/app/(home)/document-menu.tsx`, `src/app/(home)/document-row.tsx`, `src/app/(home)/documents.table.tsx`, `src/app/(home)/page.tsx`, `src/app/documents/[documentid]/document-input.tsx`, `src/app/documents/[documentid]/document-page-client.tsx`, `src/app/documents/[documentid]/editor.tsx`, `src/app/documents/[documentid]/navbar.tsx`, and `src/app/lib/error-logging.ts`.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 4 existing warnings in generated Convex files. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 9 test files, 111 tests passed; includes owner/member/non-member, role, unauthenticated, forged organization, cross-team, and image ACL cases. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors after removing two trailing spaces from the editor navbar. |

## P2-05 revision history and document lifecycle

Implemented on 2026-12-06:

- Added per-document TipTap JSON revisions. Content changes snapshot the prior content at most once per five minutes; no-op autosaves do not add revisions. Restoring a revision snapshots the current content first so the restore can be undone.
- Snapshots and restored content pass the existing TipTap validator. Restore additionally verifies that all uploaded image asset IDs belong to the document and still exist. Uploaded assets stay attached to the document while revisions may reference them; permanent deletion removes revisions first and deletes storage only when no asset rows still reference it.
- Added authorized revision listing and restore APIs. Owners and verified team members can view history; owners/editors may restore only while active; viewers cannot restore. Team access is denied for archived/trashed documents using the same fail-closed P2-04 claims.
- Added owner-only `active` → `archived`/`trashed`, `archived` → `active`/`trashed`, and `trashed` → `active` transitions. Permanent deletion is owner-only and requires the document to be in Trash. Inactive documents remain visible to their owner but are read-only and hidden from team members and the active list.
- Added active/archived/trash list views, lifecycle actions, a rich read-only revision preview, and restore controls. The editor flushes pending autosaves before lifecycle changes or revision restores; a failed save prevents the action.
- History contains content snapshots only; title changes are not versioned. The UI displays the latest 100 revisions. There is no automatic Trash expiration; owners must permanently delete items.
- P2-04 remains blocked pending verification that the deployed Clerk instance issues active-organization ID and role claims. No configuration is assumed; team access continues to fail closed without them.

Changed files: `convex/schema.ts`, `convex/documents.ts`, `convex/documents.test.ts`, `convex/images.ts`, `convex/images.test.ts`, `convex/http.ts`, `src/app/lib/document-access.ts`, `src/app/lib/error-logging.ts`, `src/app/(home)/page.tsx`, `src/app/(home)/documents.table.tsx`, `src/app/(home)/document-row.tsx`, `src/app/(home)/document-menu.tsx`, `src/app/documents/[documentid]/document-page-client.tsx`, `src/app/documents/[documentid]/editor.tsx`, `src/app/documents/[documentid]/editor-extensions.ts`, `src/app/documents/[documentid]/navbar.tsx`, `src/app/documents/[documentid]/revision-history-dialog.tsx`, `src/components/document-lifecycle-dialog.tsx`, and `src/components/remove-dialog.tsx`.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors; 4 existing warnings in generated Convex files. |
| `npx tsc --noEmit` | PASS — no TypeScript diagnostics. |
| `npm test` | PASS — 9 test files, 119 tests passed. |
| `npm run build` | PASS — production build and route generation completed. |
| `git diff --check` | PASS — no whitespace errors. |

## Current blockers

1. P2-01 final visual verification remains blocked until an authenticated Clerk session with access to a Dossier document is available.
2. P2-04 is implemented fail-closed but cannot be declared complete until the configured Clerk instance is verified to enable Organizations and include active-organization ID and role claims in Convex tokens. `organizationId` alone grants no authorization.
3. Existing non-blocking lint warnings remain.

## Change log

| Date | Change | Author |
|---|---|---|
| 2026-12-04 | Created plan and progress files; implementation not started. | Copilot |
| 2026-12-04 | Moved P0-07 into the P0 foundation after P0-01; renamed it to automated testing infrastructure; added concurrent P0 authorization tests and strengthened autosave ordering/revision requirements. Removed template responsibilities from P0-04 and kept template implementation in P1-02. | Copilot |
| 2026-12-04 | Completed P0-01 and P0-07. Fixed rename and carousel hook violations, added Vitest and an initial template test, and verified lint, TypeScript, tests, and production build. | Copilot |
| 2026-12-04 | Completed P0-02: enforced authenticated owner filtering in the paginated Convex listing and added five Convex integration tests for owner isolation, unauthenticated access, organizationId non-authorization, empty lists, and pagination. All required checks passed. | Copilot |
| 2026-12-04 | Completed P0-03: added authenticated owner-only get-by-ID, safe null behavior for missing/non-owner IDs, route query gating with loading/unavailable/error states, and six retrieval security tests. | Copilot |
| 2026-12-04 | Completed P0-04: added canonical TipTap JSON content storage, explicit owner-only save mutation, authorized hydration, legacy/missing-content fallback, and content security tests. | Copilot |
| 2026-12-04 | Completed P0-05: added debounced serialized autosave, status/retry UI, shared manual-save pipeline, unmount flush, and autosave/reload tests. All requested verification and standalone runtime validation passed. | Copilot |
| 2026-12-05 | Completed P0-06: connected authorized document titles to the editor navbar, added validated owner-only rename with pending/failure handling, and verified title authorization, validation, and reload behavior. | Copilot |
| 2026-12-05 | Completed P1-01: connected Nuqs search to debounced owner-filtered Convex full-text search, preserved pagination and clear behavior, added scoped query-error UI, and verified matching/security/pagination tests. | Copilot |
| 2026-12-05 | Completed P1-03: added recoverable create/delete/rename/save/search and route-query error feedback, pending-dialog guards, safe retry paths, and mutation failure/retry tests. | Copilot |
| 2026-12-05 | Completed P1-06: added shared server/client title and TipTap JSON validation, payload/depth/node limits, owner-preserving validation order, search-term bounds, and exact-boundary/malformed/authorization/autosave tests (65 tests pass). P0 progress status corrected to COMPLETE. | Copilot |
| 2026-12-05 | Completed P1-02: supplied canonical TipTap content for all seven templates, persisted/reloaded it through the owner-only create mutation, added owner-scoped idempotent retry, corrected the business-letter asset path, and verified all requested checks (75 tests pass). | Copilot |
| 2026-12-05 | Completed P1-04: wired editor menu actions, implemented safe plain-text clipboard operations and retryable blank creation, removed inert toolbar controls, clearly disabled out-of-scope placeholders, and verified the requested checks (80 tests pass). Standalone runtime setup was blocked by an npm `lightningcss` file-lock error. | Copilot |
| 2026-12-05 | Completed P1-05: added authenticated private Convex image upload/serve endpoints, opaque canonical asset references, server-side file validation and size limits, owner checks, retry/progress feedback, deletion cleanup, and upload/privacy/content tests (97 tests pass). All requested verification passed. | Copilot |
| 2026-12-05 | Completed P1-07: added backend title/modified sorting with stable keyset pagination, owner-safe search, server-maintained update timestamps, list loading/empty/error/pagination states, and sorting/timestamp security tests (101 tests pass). All requested verification passed. | Copilot |
| 2026-12-06 | Implemented responsive editor layout, viewport-constrained menus/dialog, touch-scrollable controls, and a width-aware touch ruler; lint, TypeScript, tests, production build, and diff checks pass. Editor visual verification remains blocked by Clerk authentication. | Copilot |
| 2026-12-06 | Attempted final visual verification in the shared browser; the target document route displayed Clerk sign-in. Requested an authenticated account with access to a Dossier document and its route/ID; made no further code changes. | Copilot |
| 2026-12-06 | Completed P2-02: improved accessible names, keyboard and menu semantics, dialog focus return, live status feedback, focus indicators, ruler keyboard controls, and contrast on gray surfaces. Lint, TypeScript, tests, build, and diff checks pass; manual screen-reader testing remains unavailable in the unauthenticated browser. | Copilot |
| 2026-12-06 | Completed P2-03: removed unused imports from the home document row/navbar, editor, and font-size extension after checking references. Retained potential public routes/assets, shared UI exports, and generated code. Lint, TypeScript, tests, build, and diff checks pass. | Copilot |
| 2026-12-06 | Completed P2-06: added privacy-safe structured error logs for swallowed frontend/HTTP failures, correlated image uploads with opaque request IDs, suppressed expected Convex errors and cancellations, and relied on Convex platform logs for uncaught function errors. Lint, TypeScript, 104 tests, production build, and diff checks pass. | Copilot |
| 2026-12-06 | Implemented P2-04 team roles and fail-closed authorization using signed Clerk active-organization claims across documents and images; added sharing/switching UI and ACL tests. Lint, TypeScript, 111 tests, production build, and diff checks pass. P2-04 remains blocked until the deployed Clerk Organizations/token-claim configuration can be verified. | Copilot |
| 2026-12-06 | Completed P2-05: added throttled TipTap revisions with safe restore and image-reference checks; owner-controlled archive/trash/restore/permanent delete with server ACLs; lifecycle list views and rich revision preview. Lint, TypeScript, 119 tests, production build, and diff checks pass. P2-04's unverified Clerk configuration remains fail-closed. | Copilot |
