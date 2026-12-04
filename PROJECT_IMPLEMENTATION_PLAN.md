# PROJECT_IMPLEMENTATION_PLAN

**Project:** Dossier  
**Basis:** [PROJECT_AUDIT.md](./PROJECT_AUDIT.md)  
**Date:** 2026-12-04  
**Status:** Planning only; no application source code is changed by this plan.

## Scope and intent

This plan defines the work required to make Dossier function securely end-to-end and become deployable. The percentages in the audit are engineering estimates, not measured metrics. Security, document retrieval, persisted content, autosave, and testability take priority over collaboration and advanced editor features.

Team sharing is **not implemented**. `organizationId` is currently only a field that can be displayed by the UI. It does not represent or enforce team membership, permissions, invitations, or authorization.

## Existing functionality to preserve

The implementation must preserve:

- Clerk sign-in and sign-out UI behavior.
- Convex/Clerk provider integration.
- Existing document creation, rename, and delete mutations.
- Owner checks in rename and delete mutations.
- Paginated document-table rendering.
- TipTap rich-text editing and the existing toolbar extensions.
- JSON and text download behavior.
- Browser print behavior.
- The static template gallery.
- The document row, rename dialog, remove dialog, menu, ruler, and export UI.

## Incomplete or disconnected functionality

Do not treat the following as complete because UI may exist:

- Document listing owner isolation.
- Document-by-ID retrieval.
- Editor document loading.
- Content persistence and autosave.
- Editor title synchronization.
- Search.
- Template initial content.
- Organization/team sharing.
- Realtime collaboration.
- Comments and drawing.
- Real image upload/storage.
- Complete file/edit/insert/format menus.
- Loading, error, empty, not-found, and unauthorized states.
- Tests, CI, monitoring, and deployment automation.

## Execution principles

1. Complete P0 security and core workflow work before P1 feature work.
2. Do not implement sharing until identity and document authorization are correct.
3. Do not add a REST API unless Convex cannot satisfy a specific requirement.
4. Store TipTap content in one consistent format; JSON is the likely default and HTML is display/export output, not the authority.
5. Use Convex authorization for every document read and mutation, not only UI guards.
6. Avoid implementing a full collaboration protocol until persistence and access control are stable.
7. Any task that changes Convex data or function contracts must regenerate checked-in Convex bindings.
8. Tests and lint/build commands must pass before a task is considered complete.

# P0 — Critical blockers

## P0-01: Restore a clean lint/build baseline

**Status:** NOT STARTED

**Files to modify**

- `src/components/rename-dialog.tsx`
- `src/components/ui/carousel.tsx`

**Implementation approach**

- Refactor `RenameDialog` title initialization so it does not synchronously call state setters inside an effect.
- Prefer keying/resetting the dialog state by document or opening it only through a controlled content component, or initialize state in an event-level handler.
- Refactor carousel state synchronization so Embla callbacks update state without triggering the lint rule that rejects synchronous effect state updates.
- Keep existing carousel behavior and dialog behavior unchanged.
- Remove or justify all lint errors introduced before changing warnings.

**Dependencies**

- None.

**Acceptance criteria**

- `npm run lint` exits successfully.
- `npm run build` exits successfully.
- Rename dialog still opens with the existing document title.
- Carousel navigation and active state still update.

**Verification**

```powershell
npm run lint
npm run build
```

**Exit evidence**

- Successful lint/build logs.
- No set-state-in-effect diagnostic on the two named files.

---

## P0-07: Establish automated testing infrastructure

**Status:** NOT STARTED

**Files to modify**

- `package.json`
- `package-lock.json`
- `eslint.config.mjs`, if test exclusions/configuration are required
- New test/configuration files under the project test directory
- `convex/documents.ts`, only if testable validators or helper extraction are required

**Implementation approach**

- Establish the testing runner immediately after P0-01, before P0-02 and P0-03 implementation begins.
- Choose one maintained test stack compatible with Next.js, React, TypeScript, Convex, and the installed runtime.
- Add unit/component tests and integration tests for Convex authorization and document lifecycle behavior.
- Prefer real authenticated Convex test contexts or test helpers supported by the installed Convex version.
- Do not mock away authorization logic; server mutations and queries must execute their real identity checks.
- Create reusable fixtures for authenticated owners, non-owners, unknown IDs, and cleanup.
- Add npm scripts for the test suite and a combined validation command.
- Application input validation remains in P1-06; P0-07 creates infrastructure and test helpers only.

**Dependencies**

- P0-01 establishes a clean lint/build baseline.
- P0-07 has no dependency on P0-02 through P0-06.

**Acceptance criteria**

- Tests execute with one documented npm command.
- Convex authorization tests can provide distinct authenticated identities.
- Lint, test, build, and Convex code generation run reproducibly.
- P0-02 and P0-03 acceptance tests are written alongside their implementation.
- P0-04/P0-05 persistence and autosave tests are added in subsequent P0 tasks.
- CI can consume the test command without interactive setup.

**Verification**

```powershell
npm test
npm run lint
npm run build
npx convex codegen
```

---

## P0-02: Secure document listing

**Status:** NOT STARTED

**Files to modify**

- `convex/documents.ts`
- `convex/schema.ts`
- `src/app/(home)/page.tsx`
- `src/app/(home)/documents.table.tsx`

**Implementation approach**

- Require authenticated identity in `documents.get`.
- Reject unauthenticated queries with `ConvexError("Unauthorized")`.
- Filter documents by owner ID using the `by_owner_id` index.
- If organization membership support is explicitly added in a later task, add authorization and organization filters only after a membership model exists.
- Do not use `organizationId` alone as authorization.
- Preserve pagination and return an empty page for authorized users with no documents.
- Add explicit loading and error states to the home table.

**Dependencies**

- P0-01 establishes a stable lint/build baseline.
- P0-07 establishes the infrastructure and fixtures needed to add authorization tests concurrently.

**Acceptance criteria**

- An unauthenticated query is rejected.
- User A cannot receive User B's documents.
- A user with no documents receives an empty result.
- Pagination continues to work within the authorized result set.
- `organizationId` presence does not grant access.

**Verification**

```powershell
npm run lint
npm run build
npx convex codegen
npx convex dev
```

Test cases to implement in the same change:

- Authenticated owner sees owned documents.
- Authenticated non-owner does not see other documents.
- Unauthenticated query rejects.
- Organization ID alone does not expose a document.

---

## P0-03: Implement secure document retrieval by ID

**Status:** NOT STARTED

**Files to modify**

- `convex/documents.ts`
- `convex/schema.ts`, if content/authorization fields are needed
- `src/app/documents/[documentid]/page.tsx`
- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/document-input.tsx`
- `convex/_generated/*` after code generation

**Implementation approach**

- Add a Convex `getById` query taking a document ID.
- Require authenticated identity.
- Fetch the document and verify the owner or any approved team permission if later implemented.
- Return not-found or access-denied semantics to the Next.js route.
- Pass the retrieved document into `Editor` and `DocumentInput`.
- The route must never infer authorization from `documentid` alone.
- For MVP, a document is accessible only by its `ownerId`.
- Render dedicated loading, not-found, and unauthorized states.

**Dependencies**

- P0-02 for the common authentication and ownership model.
- P0-07 for test infrastructure and authenticated test fixtures.

**Acceptance criteria**

- Owned document loads from `/documents/<id>`.
- Non-owner receives a denied or not-found state.
- Missing document receives a not-found state.
- Editor receives the persisted title and content.
- Direct URL access is protected.

**Verification**

```powershell
npm run lint
npm run build
npx convex codegen
npx convex dev
```

Test cases:

- Owned ID succeeds.
- Non-owner ID rejects.
- Unknown ID rejects or reports not-found.
- Unauthenticated request rejects.
- `organizationId` alone does not grant document access.

---

## P0-04: Establish canonical TipTap JSON document persistence

**Status:** NOT STARTED

**Files to modify**

- `convex/schema.ts`
- `convex/documents.ts`
- `src/app/documents/[documentid]/page.tsx`
- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/navbar.tsx`
- `convex/_generated/*` after code generation

**Implementation approach**

- Add a consistent persisted content field to the document schema. Use TipTap JSON unless a separate requirement identifies HTML as the source of truth.
- Preserve `initialContent` if it is useful for creation, but document loading should use the persisted content field.
- Add an owner-authorized Convex mutation that patches content.
- Pass loaded content to `useEditor`.
- Initialize TipTap content without creating an immediate save loop.
- Define TipTap JSON as the canonical content format.
- Store HTML only as generated/exportable output, not as a second source of truth.
- Leave template conversion and template creation to P1-02.
- Keep JSON/text/PDF export operating on the loaded editor state.

**Dependencies**

- P0-02 for access control.
- P0-03 for document retrieval.
- P0-07 for persistence tests.

**Acceptance criteria**

- Created document stores content.
- Refresh/reopen loads the latest saved content.
- User A cannot update User B's content.
- The persisted format is valid TipTap JSON and remains consistent across create/load/update.
- P1-06 owns detailed application input size and shape validation.
- Export operates on persisted document state after load.

**Verification**

```powershell
npm run lint
npm run build
npx convex codegen
npx convex dev
```

Test cases:

- Create, reload, and edit content.
- Unauthorized content update rejects.
- Canonical JSON loads into TipTap and remains JSON on update.
- Reload displays the latest acknowledged persisted content.

---

## P0-05: Implement autosave and save status

**Status:** NOT STARTED

**Files to modify**

- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/document-input.tsx`
- `convex/documents.ts`
- `convex/schema.ts`, if save metadata is added

**Implementation approach**

- Debounce editor updates before calling the content mutation.
- Assign every accepted editor revision a monotonically increasing local revision number.
- Track the latest editor revision and the latest acknowledged server revision.
- Use one active save at a time; queue or supersede newer revisions while a save is in flight.
- Prevent out-of-order save responses from acknowledging stale content or overwriting newer local content.
- Do not mark an older save acknowledged if a newer local revision exists.
- Where concurrent mutation conflicts are possible, use a revision or expected-version guard server-side.
- Avoid saving initial hydration or read-only/editor transaction events as user edits.
- Track `Saving`, `Saved`, and `Error` for the latest revision, not merely the previous mutation response.
- Keep failed saves visible and retry the latest editor revision, never a stale revision.
- Prevent navigation/data loss through unload protection while a save is pending or failed.
- Do not allow stale Convex snapshots to overwrite newer local editor state.
- Verify that the latest acknowledged content survives reload.
- Keep JSON serialization deterministic enough for automated comparison.
- Surface title save separately from content save.

**Dependencies**

- P0-03 for document identity.
- P0-04 for the content mutation and persisted format.
- P0-07 for autosave ordering, failure, retry, and reload tests.

**Acceptance criteria**

- Editing triggers one debounced save after the configured idle period.
- Rapid edits use a single active save with newer revisions queued or superseded.
- Older save responses cannot acknowledge stale content or overwrite a newer local revision.
- Latest editor revision and latest acknowledged revision are both tracked.
- Save status reflects pending, saving, saved, or failed state for the latest revision.
- Reload after acknowledgment displays the latest saved content.
- Failed saves remain visible and retry the latest revision until success.
- Initial hydration and read-only transaction events do not create empty-content overwrites.
- Navigation/unload is warned while unsaved changes or retryable failures remain.

**Verification**

```powershell
npm run lint
npm run build
npx convex dev
```

Test cases:

- Typing then waiting saves.
- Rapid typing produces ordered, debounced writes.
- Save requests complete out of order; revision 2 remains the acknowledged/latest state.
- Mutation failure displays error and retry saves the latest revision.
- Initial hydration causes no save.
- Reload after acknowledgment restores the latest content.
- Stale server state does not overwrite newer local editor state.

---

## P0-06: Connect the editor title end-to-end

**Status:** NOT STARTED

**Files to modify**

- `src/app/documents/[documentid]/document-input.tsx`
- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/page.tsx`
- `convex/documents.ts`
- `src/components/rename-dialog.tsx`

**Implementation approach**

- Replace “Untitled Document” with the loaded document title.
- Support editing the title in the editor navbar or route to the existing rename behavior.
- Reuse or split the existing `updateById` mutation for title updates.
- Validate title input and normalize an empty title to a defined default.
- Update the home document table through the existing Convex realtime subscription.

**Dependencies**

- P0-03 for the retrieved title.
- P0-02 or P0-03 authorization for title mutation.
- P0-01 for rename dialog stability.

**Acceptance criteria**

- Editor displays the real document title.
- Empty title is normalized consistently.
- Unauthorized title changes reject.
- Home and editor title stay synchronized after save.

**Verification**

```powershell
npm run lint
npm run build
npx convex dev
```

---

# P1 — Essential missing functionality

## P1-01: Implement document search

**Files to modify**

- `src/app/(home)/search-input.tsx`
- `src/app/(home)/page.tsx`
- `src/hooks/use-search-param.ts`
- `convex/documents.ts`
- `convex/schema.ts`

**Approach**

- Read the Nuqs search parameter in the home page.
- Pass the search text to a dedicated Convex query or modify `get` while preserving the pagination contract.
- Use `search_title` with owner/organization constraints when a real organization model exists.
- Until organization sharing exists, filter by owner.
- Handle empty search, clear, loading, and no-result states.

**Dependencies:** P0-02.

**Acceptance criteria**

- Search only returns documents owned by the current user.
- Clear restores the owned document list.
- Empty and loading states work.
- Search does not expose documents for another owner.

**Verification**

```powershell
npm run lint
npm run build
npm test
npx convex dev
```

---

## P1-02: Add real template content

**Files to modify**

- `src/constants/templates.ts`
- `src/app/(home)/templates-gallery.tsx`
- `convex/documents.ts`
- `convex/schema.ts`
- `src/app/documents/[documentid]/editor.tsx`

**Approach**

- Replace empty template content with explicit TipTap JSON or editor-compatible starter content.
- Fix the business-letter asset spelling mismatch.
- Add an owner-validated create operation that receives title and initial/persisted content.
- Add server-side validation for content size/type.

**Dependencies:** P0-04; P0-07; P1-06 for template payload validation.

**Acceptance criteria**

- Each template with intended content creates that content.
- Missing template asset no longer occurs.
- Blank-document template creates an empty valid document.
- Template content is reloadable.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

---

## P1-03: Complete mutation and route error handling

**Files to modify**

- `src/app/(home)/templates-gallery.tsx`
- `src/components/rename-dialog.tsx`
- `src/components/remove-dialog.tsx`
- `src/app/(home)/documents.table.tsx`
- `src/app/documents/[documentid]/page.tsx`
- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/document-input.tsx`

**Approach**

- Catch mutation failures.
- Disable repeat submissions.
- Show inline/alert/toast feedback.
- Add not-found, unauthorized, loading, and network-failure states.
- Never silently close a dialog before mutation success.

**Dependencies:** P0-02 through P0-06.

**Acceptance criteria**

- Every mutation has success/failure behavior.
- Unauthorized/not-found routes do not display false editor state.
- Pending actions prevent duplicate submissions.
- Errors are understandable and recoverable.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

---

## P1-04: Reconcile editor file menus and toolbar placeholders

**Files to modify**

- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/toolbar.tsx`
- `src/app/documents/[documentid]/document-input.tsx`
- `src/app/(home)/templates-gallery.tsx`
- `src/app/(home)/document-menu.tsx`

**Approach**

- Replace every console-only action with the requested behavior or remove it.
- Implement or remove cut/copy/paste, comment, drawing, sort, and unused heading/list items.
- Add keyboard/accessible labels to icon controls.
- Wire rename/new/remove actions to real mutations/routes.
- Keep print/export behavior.

**Dependencies:** P0-03 through P0-06.

**Acceptance criteria**

- No visible primary control silently logs or performs no action.
- All implemented controls have handlers and user feedback.
- Menu behavior is consistent in the home and editor views.
- Undo/redo and formatting actions use active editor state.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

---

## P1-05: Implement real image storage

**Files to modify**

- `src/app/documents/[documentid]/toolbar.tsx`
- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/editor.tsx`
- `convex/schema.ts`
- `convex/documents.ts`
- Environment/deployment configuration

**Approach**

- Choose Convex file storage or another approved object store.
- Add an upload endpoint/action or Convex storage flow.
- Replace temporary `URL.createObjectURL` usage.
- Store an authorized file reference or URL in document content.
- Validate file type and size.
- Add cleanup behavior for replaced/unreferenced files if required.

**Dependencies:** P0-04.

**Acceptance criteria**

- Uploaded images survive reload.
- Unauthorized document/image access is blocked.
- Invalid/oversized files are rejected.
- No temporary object URL is persisted.

**Verification**

```powershell
npm run lint
npm run build
npm test
npx convex dev
```

---

## P1-06: Add title/content validation and normalization

**Files to modify**

- `convex/documents.ts`
- `convex/schema.ts`
- `src/components/rename-dialog.tsx`
- `src/app/documents/[documentid]/document-input.tsx`
- Template creation files

**Approach**

- Define title length and trimming rules.
- Define maximum content size.
- Validate mutation arguments and stored references.
- Validate image/link protocols when persisted.
- Return stable Convex errors.

**Dependencies:** P0-04 and P0-06.

**Acceptance criteria**

- Oversized or malformed arguments reject.
- Titles are trimmed and normalize consistently.
- Content JSON is valid TipTap-compatible JSON.
- Error messages do not leak internal data.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

---

## P1-07: Improve sorting and list states

**Files to modify**

- `src/app/(home)/page.tsx`
- `src/app/(home)/documents.table.tsx`
- `src/app/(home)/document-row.tsx`
- `convex/documents.ts`
- `convex/schema.ts`

**Approach**

- Add explicit sort criteria and Convex ordering/indexes.
- Preserve pagination and owner isolation.
- Add loading, empty, and load-more terminal states.
- Add a clear no-search-results state.

**Dependencies:** P0-02 and P1-01.

**Acceptance criteria**

- Sorting is deterministic.
- Pagination still returns all expected authorized documents.
- Loading/empty/error states are correct.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

---

# P2 — Important improvements

## P2-01: Responsive editor layout

**Files**

- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/ruler.tsx`
- `src/app/documents/[documentid]/toolbar.tsx`
- `src/app/documents/[documentid]/page.tsx`
- `src/app/globals.css`

**Approach**

- Replace fixed 816px assumptions where they block mobile/tablet use.
- Keep print dimensions only in print CSS.
- Make toolbar wrap or move to an overflow menu.
- Verify ruler margins do not alter the page at invalid view sizes.

**Dependencies:** P0-04/P0-05 stable.

**Acceptance criteria**

- Desktop, tablet, and mobile editor views remain usable.
- Print output remains readable.
- Ruler controls do not produce horizontal layout overflow.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

Manual viewport verification and browser screenshots are required.

---

## P2-02: Accessibility pass

**Files**

- `src/components/ui/*`
- `src/app/(home)/*`
- `src/app/documents/[documentid]/*`
- `src/components/rename-dialog.tsx`
- `src/components/remove-dialog.tsx`

**Approach**

- Add accessible names to icon-only buttons.
- Verify dialog focus, keyboard navigation, and Escape behavior.
- Verify dropdown and menu keyboard behavior.
- Add visible focus states and semantic labels.
- Audit heading, table, form, and toolbar structure.

**Dependencies:** P1-03 and P1-04.

**Acceptance criteria**

- Core workflows are keyboard operable.
- Dialog and menu focus behavior is valid.
- Icon controls have accessible names.
- Automated accessibility audit reports no critical violations.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

Use browser accessibility tooling for manual verification.

---

## P2-03: Remove dead code and consolidate imports

**Files**

- `src/app/(home)/document-row.tsx`
- `src/app/(home)/documents.table.tsx`
- `src/app/(home)/navbar.tsx`
- `src/app/(home)/templates-gallery.tsx`
- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/toolbar.tsx`
- `src/extensions/font-size.ts`

**Approach**

- Remove only code proven unused.
- Consolidate repeated formatting/menu helpers.
- Recheck behavior with tests before and after cleanup.

**Dependencies:** P0-01 and P1-04.

**Acceptance criteria**

- No known unused imports/functions that indicate dead UI behavior.
- Tests and lint pass.
- No behavior changes.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

---

## P2-04: Organization/team sharing with explicit authorization

**Files**

- `convex/schema.ts`
- `convex/documents.ts`
- `convex/auth.config.ts`
- `src/app/(home)/*`
- `src/app/documents/[documentid]/*`
- `src/components/*`

**Approach**

- Do not implement team sharing by treating `organizationId` presence as permission.
- Introduce an explicit membership model containing organization/workspace ID, user ID, and role.
- Add membership queries/checks in every authorized document read and mutation.
- Add document ACL or organization-role checks.
- Add sharing invite/revoke UI and server mutations.
- Decide private, organization, and public roles before implementation.
- Add organization indexes and membership indexes.

**Dependencies:** P0-02 through P0-06 and P1-01/P1-03/P1-06.

**Acceptance criteria**

- A membership record is required for organization access.
- Roles and document permissions are enforced server-side.
- `organizationId` alone grants no access.
- Non-members cannot retrieve or mutate shared documents.
- Invite/revoke operations are auditable.

**Verification**

```powershell
npm run lint
npm run build
npm test
npx convex dev
```

Add positive and negative cross-user and cross-organization authorization tests.

---

## P2-05: Revision history, restore, duplicate, and lifecycle operations

**Files**

- `convex/schema.ts`
- `convex/documents.ts`
- `src/app/(home)/*`
- `src/app/documents/[documentid]/*`

**Approach**

- Add revisions only after persisted content and authorization are stable.
- Add owner/ACL checks to every lifecycle mutation.
- Store revision metadata and content snapshots or a versioning strategy.
- Add duplicate, archive/trash, restore, and permanent-delete behavior only if requirements are approved.

**Dependencies:** P0-02 through P0-05, P2-04 for team ACLs.

**Acceptance criteria**

- Authorized users can restore or duplicate where supported.
- Unauthorized users cannot access revisions.
- Deleted and archived content follows a consistent lifecycle.
- Revisions do not leak another user's content.

**Verification**

```powershell
npm run lint
npm run build
npm test
npx convex dev
```

---

## P2-06: Logging and monitoring

**Files**

- `convex/documents.ts`
- `src/components/convex-client-provider.tsx`
- `src/app/layout.tsx`
- Deployment/platform configuration
- New error-reporting configuration if an approved service is chosen

**Approach**

- Add structured logs for authorization failures and mutation errors.
- Integrate an approved error monitoring service.
- Capture correlation/request context without secrets or document content.
- Add health and deployment diagnostics if the platform supports them.

**Dependencies:** P0/P1 core stability.

**Acceptance criteria**

- Critical failures create observable logs.
- Secrets and document content are not logged.
- Auth/configuration failures are diagnosable.
- Alerts exist for repeated P0 failures.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

Use platform logs and a controlled injected failure to verify delivery.

---

# P3 — Advanced features

## P3-01: Realtime collaboration

**Files**

- `convex/schema.ts`
- `convex/documents.ts`
- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/page.tsx`
- `src/components/convex-client-provider.tsx`
- New collaboration provider/modules

**Approach**

- Require a completed explicit sharing/ACL model.
- Decide whether to use Convex-native synchronization or a dedicated collaboration provider.
- Implement conflict strategy, presence, cursors, and reconnect behavior.
- Keep server authorization authoritative.
- Define whether autosave remains the persistence source or collaboration state is canonical.

**Dependencies:** P0-03/P0-04/P0-05, P2-04.

**Acceptance criteria**

- Authorized collaborators can edit in realtime.
- Non-members cannot join or read.
- Conflicts/reconnect do not corrupt content.
- Persistence remains correct after reconnect.

**Verification**

- Multi-browser/session integration tests.
- Full lint/build/test commands.
- Reconnect and simultaneous-edit test scenarios.

---

## P3-02: Comments

**Files**

- `convex/schema.ts`
- `convex/documents.ts`
- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/toolbar.tsx`
- New comment components

**Approach**

- Add comment/reply/thread models.
- Anchor comments to a stable document range or block ID.
- Check document ACL for read/write/reply/resolution.
- Add comment UI and mention behavior only if required.

**Dependencies:** P0-04 and P2-04.

**Acceptance criteria**

- Authorized users can create/reply/resolve comments.
- Non-members cannot access comments.
- Range anchors update predictably after edits.

**Verification**

```powershell
npm run lint
npm run build
npm test
npx convex dev
```

---

## P3-03: Drawing and annotation

**Files**

- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/editor.tsx`
- `convex/schema.ts`
- `convex/documents.ts`
- New drawing components/assets

**Approach**

- Select a supported drawing format/storage strategy.
- Integrate drawing into the document content or as an authorized attachment.
- Prevent drawing assets from becoming orphaned or inaccessible.

**Dependencies:** P0-04, P1-05.

**Acceptance criteria**

- Drawing persists.
- Authorized users can edit/view it.
- Unauthorized users cannot access drawing assets.

**Verification**

```powershell
npm run lint
npm run build
npm test
```

---

## P3-04: CI/CD and deployment automation

**Files**

- New `.github/workflows/*` or equivalent CI files
- `package.json`
- `next.config.ts`
- Convex/Clerk environment configuration
- Deployment/platform configuration

**Approach**

- Create CI jobs for lint, test, build, and Convex code generation.
- Configure separate development, preview, and production environments.
- Deploy Convex and Next.js from the CI system.
- Require passing P0/P1 tests and security checks before production deployment.

**Dependencies:** P0-01 through P0-07, P1/P2 core tasks.

**Acceptance criteria**

- Pull requests run lint, test, codegen, and build.
- Production deploy is blocked on failures.
- Environment variables are separately configured.
- No secret is committed or exposed as `NEXT_PUBLIC_*`.

**Verification**

```powershell
npm run lint
npm test
npm run build
npx convex codegen
```

Validate a preview deployment and a production deployment separately.

---

# Dependency-aware execution order

```text
P0-01 -> P0-07
P0-01 -> P0-07 -> P0-02 -> P0-03
P0-07/P0-02/P0-03 -> P0-04 -> P0-05
P0-02/P0-03/P0-07 -> P0-06
P0-02/P0-07 -> P1-01 -> P1-07
P0-04/P0-07 -> P1-02
P0-04/P0-06/P0-07 -> P1-06 -> P1-02/P1-05
P0-02/P0-03/P0-04/P0-05/P0-06 -> P1-03/P1-04
P0/P1 -> P2-01/P2-02/P2-03/P2-06
P0/P1 -> P2-04 -> P2-05
P0/P1/P2-04 -> P3-01/P3-02/P3-03
P0/P1/P2 complete -> P3-04
```

## Recommended implementation batches

### Batch 1 — Stabilize and secure

1. P0-01
2. P0-07
3. P0-02
4. P0-03

### Batch 2 — Make the editor real

1. P0-04
2. P0-05
3. P0-06

### Batch 3 — Test and harden

P0-07 is completed in Batch 1; use it throughout this batch.

1. P1-03
2. P1-06

### Batch 4 — Essential product features

1. P1-01
2. P1-02
3. P1-04
4. P1-05
5. P1-07

### Batch 5 — Important hardening

1. P2-01
2. P2-02
3. P2-03
4. P2-06
5. P2-04
6. P2-05

### Batch 6 — Advanced and optional

1. P3-04
2. P3-01
3. P3-02
4. P3-03

# Testing and verification matrix

| Area | Minimum automated verification | Manual verification |
|---|---|---|
| Build/lint | `npm run lint`, `npm run build` | Confirm route rendering and provider startup |
| Convex code | `npx convex codegen`, Convex tests/dev | Verify auth context and realtime updates |
| Listing | Owner/non-owner/unauthed tests | Verify no cross-user rows render |
| Document retrieval | Owned/missing/non-owner tests | Direct URL navigation |
| Persistence | Create/edit/reload tests | Typing, refresh, navigation |
| Autosave | Debounce/success/failure tests | Network throttling/offline behavior |
| Search | Owner-filtered search tests | Clear and no-result behavior |
| Templates | Template data tests | Asset and starter content rendering |
| Mutations | Success/failure/authorization tests | Dialog state and retry behavior |
| Sharing | Membership/role positive and negative tests | Invite/revoke workflows |
| UI/accessibility | Component/a11y tests | Keyboard/screen-reader/manual viewport |
| Deployment | CI lint/test/build/codegen | Preview and production smoke tests |

# Deployment gate

Do not deploy as a production document service until:

- P0-01 through P0-07 pass.
- P1-01 through P1-06 pass or are explicitly removed from scope.
- Cross-user document access is tested and verified.
- Persistence and autosave are tested under network failure.
- Environment configuration is separate and secret-free.
- Monitoring and incident logs exist.
- CI runs lint, tests, codegen, and build.

# Estimated implementation effort

These estimates are planning ranges, not measured metrics:

- P0: approximately 2–3 weeks with one experienced full-stack engineer.
- P1: approximately 2–3 additional weeks.
- P2: approximately 2–4 additional weeks.
- P3: approximately 4–10 additional weeks depending on scope.

The final project completion and deployment-readiness percentages must be recalculated from implemented and verified behavior, not inferred from task count.
