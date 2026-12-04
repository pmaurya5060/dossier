# PROJECT_AUDIT

**Audit date:** 2026-12-04  
**Repository:** `pmaurya5060/dossier`  
**Audit scope:** Complete tracked source and configuration under the repository root; dependencies, generated build output, and `node_modules` were not treated as implementation.

## 1. Project Overview

Dossier is intended to be a browser-based document editor with a Google Docs-like interface. The implemented portions provide:

- Clerk-authenticated Next.js application shell.
- A Convex-backed document list.
- Document creation from visual templates.
- Rename and delete operations.
- A TipTap rich-text editor with formatting, tables, images, links, lists, rulers, and export actions.

The project is not yet a complete document product. Document content is not persisted or loaded, the editor document route does not fetch or validate the requested document, search is not connected to a backend query, and sharing/collaboration fields exist in the schema but are not implemented.

**Target users:** Individual and potentially organization-based document users.

**Main intended use cases:**

- Sign in.
- Create a blank or template document.
- Edit and format rich text.
- Rename, open, duplicate-style navigation, export, or delete documents.
- Search documents.
- Share documents with collaborators.
- Autosave and resume a document.

## 2. Tech Stack

| Area | Technology |
|---|---|
| Frontend framework | Next.js 15.3.5 App Router, React 18.3.1 |
| Language | TypeScript 5, strict mode enabled |
| Styling | Tailwind CSS 4, custom CSS |
| Rich-text editor | TipTap 3 with StarterKit, tables, task lists, links, images, highlights, text style, custom font-size and line-height extensions |
| State | Zustand for the active TipTap editor; Nuqs for URL search state |
| Authentication | Clerk Next.js, Clerk middleware |
| Backend/database | Convex mutations, queries, realtime client, and document table |
| UI primitives | Radix UI and custom components |
| Icons | Lucide React and React Icons |
| Date formatting | date-fns |

### 2.1 Environment and configuration

The repository uses these environment/configuration names:

- `CONVEX_DEPLOYMENT`
- `NEXT_PUBLIC_CONVEX_URL`
- `NEXT_PUBLIC_CONVEX_SITE_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`

No actual secret values are reproduced in this report.

The Convex auth configuration also contains a Clerk domain value. It should be environment-driven rather than hardcoded for reliable production and preview deployments.

## 3. Architecture Explanation

### 3.1 Request and component flow

1. Next.js middleware runs Clerk authentication checks.
2. The root layout wraps all pages with `NuqsAdapter` and `ConvexClientProvider`.
3. `ConvexClientProvider` creates a Convex client and supplies Clerk authentication through `ConvexProviderWithClerk`.
4. Unauthenticated users see a Clerk sign-in UI; authenticated users render application routes.
5. Convex React hooks call Convex mutations and queries.
6. Convex queries/mutations read or mutate the `documents` table through Convex server functions.
7. The active TipTap editor is held in a Zustand store so the editor toolbars can access it.

The project has no separate REST API layer. Convex functions are effectively the backend.

### 3.2 Frontend architecture

- App Router pages live under `src/app`.
- Shared UI primitives live under `src/components/ui`.
- Application dialogs live under `src/components`.
- The editor Zustand store lives at `store/use-editor-store.ts`.
- Search URL state is handled by `src/hooks/use-search-param.ts`.
- Templates are static UI data in `src/constants/templates.ts`.

### 3.3 Backend architecture

The backend consists only of `convex/documents.ts` and the `documents` table schema in `convex/schema.ts`.

There are no Next.js route handlers, REST endpoints, services/controllers, or worker jobs.

### 3.4 Database architecture

One table is defined:

**`documents`**

- `title: string`
- `initialContent: optional string`
- `ownerId: string`
- `roomId: optional string`
- `organizationId: optional string`

Indexes:

- `by_owner_id(ownerId)`
- `by_organization_id(organizationId)`
- `search_title(title)` with `ownerId` and `organizationId` filter fields

The table has no updated timestamp, content field, revision field, soft-delete field, or access-control model.

## 4. Complete Folder Structure Explanation

- `src/app/layout.tsx`: Global providers and metadata.
- `src/app/(home)/`: Authenticated home page, document table, search, navbar, templates, and document menu.
- `src/app/documents/[documentid]/`: Editor route and rich-text UI.
- `src/app/documents/page.tsx`: Placeholder route.
- `src/components/`: Convex/Clerk provider, loader, and rename/delete dialogs.
- `src/components/ui/`: Radix-based reusable UI primitives.
- `src/constants/templates.ts`: Static template metadata.
- `src/extensions/`: Custom TipTap font-size and line-height extensions.
- `src/hooks/use-search-param.ts`: Nuqs URL query-state hook.
- `store/use-editor-store.ts`: Zustand storage for the active editor.
- `convex/documents.ts`: Convex create, list, rename, and delete functions.
- `convex/schema.ts`: Convex document schema.
- `convex/auth.config.ts`: Clerk/Convex issuer configuration.
- `convex/_generated/`: Generated Convex API/model bindings.
- `public/`: Static template thumbnails and logos.

## 5. Implemented Features

| Feature | Status | Implementation Details | Remaining Work |
|---|---|---|---|
| Clerk sign-in gate | COMPLETE with configuration caveat | `ConvexClientProvider` renders `<SignIn>` when unauthenticated and wraps Convex with Clerk auth. | Verify production issuer/domain, configure all environments, and add explicit auth failure handling. |
| Clerk middleware | PARTIALLY COMPLETE | `src/middleware.ts` applies `clerkMiddleware` and route matching. | Confirm protected-route policy and production configuration. |
| Home document list | PARTIALLY COMPLETE | Paginated Convex query and table UI are implemented. | Fix owner filtering, search, sorting, loading failure, empty state, and access control. |
| Create document from template | PARTIALLY COMPLETE | The template gallery calls `api.documents.create` and routes to the new editor URL. | Add initial rich content, propagate errors, and fix broken template assets. |
| Rename document | PARTIALLY COMPLETE | Rename dialog calls `api.documents.updateById`; Convex verifies owner. | Fix form set-state lint issue, add mutation error UI, and make title editable on the editor page. |
| Delete document | PARTIALLY COMPLETE | Delete dialog calls `api.documents.removeById`; Convex verifies owner. | Add error UI and confirmation/result feedback. |
| TipTap rich-text editing | COMPLETE for in-memory editing | The editor configures starter nodes, headings, highlights, colors, links, tables, tasks, images, text align, custom font size, and line height. | Add persistence and document loading. |
| Formatting toolbar | NEEDS IMPROVEMENT | Many formatting commands are wired; font family, size, headings, alignment, colors, lists, undo/redo, and images have implementations. | Complete inactive placeholders and fix toolbar bugs/layout. |
| Ruler | PARTIALLY COMPLETE | A draggable ruler UI changes left/right margin state. | Connect state to page/editor margins and remove interaction edge cases. |
| Export JSON/text | COMPLETE locally | JSON and plain text are downloaded from the current editor state. | Add filename/document title and error/empty-state handling. |
| Print/PDF | PARTIALLY COMPLETE | Print and browser PDF print are implemented. | Improve print CSS and provide a real PDF/export flow if required. |
| Search input | PARTIALLY COMPLETE | The UI writes a `search` URL parameter. | Connect it to the document query and clear stale state. |
| Open document/new tab | PARTIALLY COMPLETE | Document rows and menu route to `/documents/<id>`. | Fetch/authorize/load the document and persist content. |

## 6. Partially Implemented Features

- **Pagination:** UI supports load-more, but the backend `get` query lists every document in the Convex deployment rather than applying ownership or organization filters.
- **Search:** `search_title` exists in schema, but no query consumes search text. The UI's Nuqs parameter is not read by `documents.get`.
- **Template creation:** The mutation receives `title` and `initialContent`, but template clicks always pass an empty string.
- **Document opening:** The route uses the `documentid` only by receiving it and not using it.
- **Document title:** The editor `DocumentInput` always displays “Untitled Document” and is not connected to Convex.
- **Editor title rename:** The home rename flow works by ID, but the editor navbar has no functional rename/remove/new actions.
- **Sharing:** `organizationId` can be displayed as “Shared,” but no mutation sets it and no organization-sharing flow exists.
- **Image upload:** Local file selection creates a temporary browser object URL. It is not uploaded or stored.
- **Ruler:** Margin state is visual-only and not applied consistently to the editor content.
- **Cut/copy/paste:** Navbar menu items have no implementation.
- **Headings/lists/menu formatting:** Several navbar menu entries are non-functional despite appearing as controls.
- **PDF export:** Browser print is used rather than a server/client PDF export.

## 7. Missing Features

- Document content persistence and reload.
- Document-by-ID Convex query.
- Autosave/debounce and save status tied to real persistence.
- Initial template content.
- Search result query.
- Sorting.
- Organization/workspace membership and document sharing.
- Live collaboration/realtime presence/rooms.
- Document invitations and permissions.
- Duplicate document.
- Move/archive/trash semantics.
- Restore deleted document.
- Revision history.
- Commenting.
- Drawing.
- Real image upload/storage.
- Spellcheck service or integrated UI behavior.
- In-app search within document.
- Collaboration cursors.
- Reliable loading, mutation error, and offline states.
- Dedicated 404/unauthorized editor state.
- Automated tests and test fixtures.
- CI/CD and deployment configuration.
- Observability, structured logging, and audit trails.

## 8. Broken Features and Bugs

### P0/P1 issues identified

1. **Document data isolation vulnerability:** `convex/documents.ts::get` returns all documents. It does not authenticate or filter by `ownerId`/organization.
2. **Document route cannot load a document:** `src/app/documents/[documentid]/page.tsx` receives `documentid` but does not query it. `Editor` does not receive a document or its `initialContent`.
3. **Edits are not saved:** `Editor` state is only in memory; no mutation writes editor JSON or HTML.
4. **Search is disconnected:** Search state is changed in the URL, but `get` ignores all arguments other than pagination and no search parameter is read.
5. **Build/lint is broken:** `npm run lint` and `npm run build` fail on two React hook lint violations:
   - `src/components/rename-dialog.tsx:37`
   - `src/components/ui/carousel.tsx:114`
6. **Template asset typo:** `src/constants/templates.ts` uses `/buisness-letter.svg`, while the tracked asset is `/business-letter.svg`.
7. **Editor title is false/static:** `DocumentInput` always displays “Untitled Document,” even for named documents.
8. **Navbar actions are placeholders:** New, rename, remove, comment, drawing, cut, copy, paste, and some heading/list actions are not connected to behavior.
9. **Toolbar placeholder actions log to console:** Search, comment, and sort handlers in `toolbar.tsx` only call `console.log`.
10. **Image upload is not durable:** Uploaded images become blob URLs that are not uploaded to Convex or external storage.
11. **Mutation failures are silent from the UI:** Template creation, rename, and delete mostly rely on promises without user-visible error handling.
12. **Auth issuer is hardcoded:** `convex/auth.config.ts` has a fixed Clerk domain instead of using environment configuration.

### Other concrete issues

- `Toolbar` does not use `isActive` in `ToolBarbuttonProps`; one destructured variable in the toolbar is unused.
- The fixed 816px document width and 204-unit layout reduce responsiveness and may cause awkward mobile behavior.
- Several icon-only buttons lack accessible names/tooltips.
- Prompt-based image/link insertion is not a polished or accessible editor UX.
- The placeholder route `src/app/documents/page.tsx` returns only “Documents Page.”
- `roomId`, `organizationId`, `initialContent`, and search indexes are currently underused or unused.
- There are many unused imports and functions, indicating incomplete menu/tool integration.

## 9. End-to-End Workflow Analysis

### Workflow A: Sign in

1. User opens the app.
2. Clerk middleware and `ConvexClientProvider` check auth.
3. Authenticated: application renders; unauthenticated: `<SignIn>` is shown.
4. Convex receives Clerk auth via `ConvexProviderWithClerk`.

**Result:** Authentication shell appears implemented, but issuer/domain configuration must be verified per environment.

### Workflow B: View documents

1. Home page calls `usePaginatedQuery(api.documents.get, {}, 5)`.
2. Convex executes `documents.get`.
3. Convex paginates the entire documents table.
4. `DocumentsTable` renders `DocumentRow`.

**Result:** Works for a single tenant in simple development conditions, but leaks all documents across owners and has no search/sorting/filtering.

### Workflow C: Create template document

1. User clicks a template.
2. `useMutation(api.documents.create)` inserts a row.
3. Convex creates an owner by Clerk subject.
4. Client receives an ID and navigates to `/documents/<id>`.

**Result:** The document row is created, but the selected template's content is always blank and the template content field is not used.

### Workflow D: Open/edit document

1. User clicks a row or opens the URL.
2. Next.js receives `documentid`.
3. The page renders `Editor` but does not fetch the ID.
4. TipTap opens with an empty editor.
5. Formatting updates only the local Zustand/editor state.

**Result:** Broken end-to-end; edits do not save and reopening loses changes.

### Workflow E: Rename

1. User opens the row menu and rename dialog.
2. Client calls `api.documents.updateById`.
3. Convex verifies identity and ownership, then patches `title`.
4. Convex realtime query updates the home table.

**Result:** Implemented for an owner, subject to mutation error handling and lint cleanup.

### Workflow F: Delete

1. User confirms deletion.
2. Client calls `api.documents.removeById`.
3. Convex verifies identity, owner, and document existence.
4. Convex deletes the row.

**Result:** Implemented for an owner, without user-visible success/error behavior.

### Workflow G: Search

1. User submits text.
2. Nuqs writes `search` to the URL.
3. Home query does not read or send that value.

**Result:** Non-functional.

### Workflow H: Export

1. User selects JSON/text or print.
2. JSON/text is generated from TipTap state and downloaded.
3. PDF uses browser print.

**Result:** Works locally for unsaved editor content; cannot export persisted document content because loading/persistence is missing.

## 10. Technical Debt and Security Issues

### Security

- **Cross-user data exposure:** `documents.get` must be fixed as a P0.
- **Direct route access:** The editor route should query and authorize the document by ID.
- **Hardcoded auth domain:** Move Clerk issuer domain into environment configuration.
- **Environment leak risk:** `NEXT_PUBLIC_*` variables are public by design; only publishable URLs/keys should be public. Keep `CLERK_SECRET_KEY` server-only.
- **No server-side validation of document title/content:** Convex title mutation accepts a string and rename dialog defaults content, but there are no length/normalization limits.
- **No sharing authorization model:** Organization and room fields are not enforced.
- **Image security:** External URLs and temporary object URLs create XSS/availability/storage integrity concerns only where rendered HTML is later persisted and trusted.

### Technical debt

- Generated Convex code is checked in and should be regenerated by the deployment workflow.
- Duplicate/unused imports and functions.
- Unhandled promise errors.
- Fixed hardcoded layout dimensions.
- Static metadata title and description remain from the Next.js starter.
- README is unmodified framework boilerplate.
- No testing configuration.
- No deployment or CI configuration.
- No structured logging.
- No database migration strategy.
- No versioning/revisions.

## 11. Remaining Work — Prioritized Task List

| ID | Priority | Task | Why required | Exact files | Dependencies | Outcome | Complexity | Estimate |
|---|---|---|---|---|---|---|---|---|
| T01 | P0 | Fix lint-blocking React hook violations | Build and lint currently fail. | `src/components/rename-dialog.tsx`, `src/components/ui/carousel.tsx` | None | Clean lint/build path | Easy | 2-4 hours |
| T02 | P0 | Scope document list to authenticated owner/organization | Prevent cross-user document disclosure. | `convex/documents.ts`, `convex/schema.ts` | Auth configuration | Each user sees only authorized documents | Medium | 4-8 hours |
| T03 | P0 | Implement get-by-ID and access control | Editor route otherwise loads arbitrary/unknown IDs. | `convex/documents.ts`, `src/app/documents/[documentid]/page.tsx` | T02 | Authorized document loaded or safe not-found/denied state | Medium | 4-8 hours |
| T04 | P0 | Persist rich-text content and initial content | Core document editor is unusable across refreshes. | `convex/schema.ts`, `convex/documents.ts`, `src/app/documents/[documentid]/editor.tsx`, template/gallery files | T03 | JSON/HTML content survives reload | Hard | 2-4 days |
| T05 | P0 | Connect editor title to document | Prevent “Untitled” false state and enable title updates. | `src/app/documents/[documentid]/document-input.tsx`, editor navbar/page | T03, T04 | Real title shown and saved | Medium | 4-8 hours |
| T06 | P0 | Implement environment-specific Clerk/Convex configuration | Prevent hardcoded/deployment failures. | `convex/auth.config.ts`, provider/layout, `.env.local` template or README | Deployment accounts | Development/preview/prod auth works | Medium | 4-8 hours |
| T07 | P1 | Implement search with Convex search index | Search UI is currently decorative. | `src/app/(home)/search-input.tsx`, page/table, `convex/documents.ts` | T02 | Search returns owned/authorized matching documents | Medium | 1-2 days |
| T08 | P1 | Add template initial content | Existing templates do not become template documents. | `src/constants/templates.ts`, `convex/documents.ts`, template gallery | T04 | Selecting a template loads starter content | Medium | 1-2 days |
| T09 | P1 | Fix template asset spelling | One gallery item loads a missing asset. | `src/constants/templates.ts`, `public/business-letter.svg` | None | Business-letter thumbnail renders | Easy | 15-30 minutes |
| T10 | P1 | Add loading/error/not-found/unauthorized states | Core routes currently expose missing and failure states poorly. | Home table, provider, editor page, dialogs | T02-T05 | Reliable UX for failures | Medium | 1-2 days |
| T11 | P1 | Implement mutation error feedback | Create/rename/delete failures are silent. | Template gallery, rename/remove dialogs | T04 | Users receive clear success/error feedback | Medium | 1 day |
| T12 | P1 | Implement document menu actions in editor navbar | Several visible File menu controls do nothing. | `src/app/documents/[documentid]/navbar.tsx` | T03-T05 | New/rename/remove/print/export work consistently | Medium | 1-2 days |
| T13 | P1 | Complete or remove placeholder toolbar actions | Search/comment/sort/cut/paste/heading/list controls are misleading. | `src/app/documents/[documentid]/toolbar.tsx`, navbar | Requirements decision | No dead controls or implement requested features | Medium | 2-4 days |
| T14 | P1 | Implement real image upload | Local object URLs are not persisted. | Editor, toolbar, navbar, storage integration | Storage decision | Images survive reload and load by authorized users | Hard | 2-3 days |
| T15 | P1 | Add input validation and normalization | Prevent invalid titles, oversized content, and malformed links. | Convex mutations; editor/forms | T04 | Predictable validated data | Medium | 1-2 days |
| T16 | P1 | Add editor route tests and core mutation tests | No automated coverage exists. | New test files/config | T01-T15 | Prevent regressions | Hard | 3-5 days |
| T17 | P2 | Implement sorting and load-state polish | Improve usable document list. | Home page/table/row, Convex query | T02, T07 | Sort and paginate correctly | Medium | 1-2 days |
| T18 | P2 | Implement organization sharing and permissions | Existing schema fields imply sharing not yet enforced. | Convex schema/documents, home/editor UI | T02 | Private/shared documents behave correctly | Hard | 4-7 days |
| T19 | P2 | Responsive editor layout | Fixed canvas dimensions hurt smaller screens. | Editor, ruler, toolbar, CSS | T04 | Editor fits desktop/tablet/mobile | Medium | 2-3 days |
| T20 | P2 | Accessibility pass | Menus/dialogs/icon controls need keyboard and screen-reader quality. | UI primitives and all custom controls | None | Accessible labels, focus, and keyboard navigation | Medium | 2-4 days |
| T21 | P2 | Remove dead imports and duplicated logic | Lower lint warnings and maintenance cost. | Multiple source files | T01 | Clean code and lint | Easy/Medium | 1-2 days |
| T22 | P2 | Add revision history/restore/duplicate | Standard document lifecycle features. | Convex schema/documents and UI | T04 | Document lifecycle complete | Hard | 5-10 days |
| T23 | P2 | Add observable logging/monitoring | Diagnose auth and mutation failures. | Convex functions/provider/routes | T02-T15 | Errors are logged and monitored | Medium | 1-3 days |
| T24 | P3 | Live collaboration and room support | `roomId` exists but no collaboration implementation. | Convex schema, editor, provider | T04, T18, storage | Multi-user editing | Hard | 2-4 weeks |
| T25 | P3 | Comments | Comment control exists but is not implemented. | Editor, schema, UI | T04, T18 | Comments and resolution | Hard | 1-2 weeks |
| T26 | P3 | Drawing | Drawing menu item exists but no implementation. | Editor and navbar | T04 | Drawing annotations | Hard | 1-2 weeks |
| T27 | P3 | Advanced deployment/CI | Production rollout needs repeatable automation. | CI config, Next/Convex deployment setup | Core P0/P1 complete | Automated checks and deploy | Medium | 2-5 days |

## 12. Testing Requirements

No test files or test runner configuration are tracked.

Minimum required testing:

1. Authentication:
   - unauthenticated redirect/sign-in.
   - invalid/expired session.
   - authenticated Convex identity.
2. Document queries/mutations:
   - owner cannot read another owner's document.
   - owner can read/update/delete.
   - unauthorized mutation rejects.
   - nonexistent ID behavior.
   - title validation.
3. Create/template flow:
   - blank and template initial content.
   - route receives the created ID.
   - mutation failure leaves UI recoverable.
4. Editor:
   - load persisted JSON/HTML.
   - autosave/debounce.
   - refresh recovery.
   - formatting and custom extensions.
   - image upload and URL safety.
5. Search/pagination:
   - owner filter.
   - search text.
   - load-more boundaries.
   - empty results.
6. UI:
   - responsive viewports.
   - keyboard navigation.
   - dialogs and menu focus.
   - print/export output.
7. Build:
   - production build.
   - lint.
   - TypeScript.

## 13. Deployment Requirements

Before deployment:

- Provide separate Convex deployments and environment variables for development, preview, and production.
- Configure Clerk publishable key and secret for the same deployment environment.
- Configure Clerk JWT issuer domain in Convex.
- Set Convex environment variables in the Convex Dashboard.
- Remove hardcoded issuer/domain values.
- Add a deployment CI workflow for lint, build, tests, generated API verification, Convex deploy, and Next.js deploy.
- Add storage/CDN configuration if document images are implemented.
- Configure CSP, security headers, allowed image origins, cache policy, and public file handling.
- Add runtime error monitoring and Convex/Next logs.
- Add automated database/schema validation.
- Add 404, 401/403, health, and failure pages.
- Provide explicit `NEXT_PUBLIC_*` values and never place secrets in public variables.

## 14. Overall Completion Percentage

### Functional completion: approximately 35–40%

**Basis:** Authentication shell, document create/list/rename/delete mutations, a rich in-memory editor, and partial export UI are present. The central intended workflow—create, open, edit, persist, reload—is not complete. Search, sharing, real templates, collaboration, and comments are absent or disconnected. This estimate is an engineering judgment based on source tracing, not a measured feature-completion score.

### Production readiness: approximately 15–20%

**Basis:** The build currently fails lint, the document list has cross-user access exposure, there is no persisted document content, auth configuration is hardcoded, no tests exist, no deployment automation exists, and mutation/error states are incomplete. The UI may compile, but it is not safe or operational as a multi-user production document service.

## 15. Estimated Time to Completion

Assuming one experienced full-stack engineer and no live-collaboration implementation:

- **P0/P1 essential work:** approximately 3–5 weeks.
- **P2 product hardening:** approximately 2–3 additional weeks.
- **P3 collaboration/comments/drawing:** additional 4–8 weeks depending on scope.

The central P0 blockers are persistence and access control. Until those are done, the project should not be exposed as a production document application.

## 16. Recommended Implementation Sequence

1. Fix lint/build blockers.
2. Secure and filter the Convex document query.
3. Implement get-by-ID and route authorization.
4. Add persisted document content and autosave.
5. Make editor title content persistent and connected.
6. Repair template creation and asset names.
7. Implement loading/error/not-found states.
8. Implement search and sorting.
9. Implement mutation feedback and editor menu actions.
10. Implement real image storage.
11. Add organization sharing and permissions.
12. Add tests, monitoring, CI, deployment, and responsive/accessibility hardening.
13. Add optional collaboration/comments/drawing only after core reliability is proven.

# MASTER HANDOFF CONTEXT FOR GPT

## Project objective

Dossier is an authenticated document editor intended to create, list, open, edit, export, rename, and delete rich-text documents. It is partially implemented as a Next.js + Clerk + Convex application with a TipTap editor.

## Target users

- Individual authenticated users.
- Future organization/team users if `organizationId` sharing is implemented.

## Tech stack

- Next.js 15 App Router
- React 18
- TypeScript strict mode
- Tailwind CSS 4
- TipTap 3
- Clerk
- Convex
- Nuqs
- Zustand

## Architecture

Next.js UI pages call Convex React hooks. Convex mutations/queries operate on one `documents` table. Clerk authentication is injected into Convex via `ConvexProviderWithClerk`. The active TipTap editor is stored in Zustand. There is no traditional REST backend.

## Existing functionality

- Clerk sign-in shell.
- Clerk middleware.
- Paginated home document table.
- Document creation mutation.
- Owner-checked rename/delete mutations.
- TipTap rich-text editor.
- Partially implemented formatting toolbar.
- Print and JSON/text downloads.
- Static template gallery.

## Missing functionality

- Persisted editor content.
- Document loading by ID.
- Search.
- Template initial content.
- Sharing/organization authorization.
- Autosave.
- Revisions.
- Real image storage.
- Collaboration.
- Comments.
- Drawing.
- Tests.
- CI/deployment setup.

## Critical bugs

- `convex/documents.ts::get` has no owner filter and exposes all documents.
- Editor route never loads document content or validates access.
- Editor changes are never persisted.
- Search is not implemented against Convex.
- `npm run build`/`npm run lint` fail on two set-state hook lint violations.
- Template image filename is misspelled.
- Several visible controls are placeholders.
- The editor title is hardcoded.
- Uploaded images use temporary local blob URLs.
- Auth domain is hardcoded.

## Relevant file paths

### Frontend

- `src/app/layout.tsx`
- `src/app/(home)/page.tsx`
- `src/app/(home)/navbar.tsx`
- `src/app/(home)/search-input.tsx`
- `src/app/(home)/templates-gallery.tsx`
- `src/app/(home)/documents.table.tsx`
- `src/app/(home)/document-row.tsx`
- `src/app/(home)/document-menu.tsx`
- `src/app/documents/[documentid]/page.tsx`
- `src/app/documents/[documentid]/editor.tsx`
- `src/app/documents/[documentid]/navbar.tsx`
- `src/app/documents/[documentid]/document-input.tsx`
- `src/app/documents/[documentid]/toolbar.tsx`
- `src/app/documents/[documentid]/ruler.tsx`
- `src/components/convex-client-provider.tsx`
- `src/components/rename-dialog.tsx`
- `src/components/remove-dialog.tsx`
- `store/use-editor-store.ts`
- `src/constants/templates.ts`
- `src/hooks/use-search-param.ts`

### Backend/database

- `convex/documents.ts`
- `convex/schema.ts`
- `convex/auth.config.ts`
- `convex/_generated/api.d.ts`
- `convex/_generated/dataModel.d.ts`

### Configuration

- `src/middleware.ts`
- `package.json`
- `tsconfig.json`
- `next.config.ts`
- `eslint.config.mjs`
- `tailwind.config.ts`
- `postcss.config.mjs`

## Convex API endpoints/functions

- `api.documents.create`
- `api.documents.get`
- `api.documents.removeById`
- `api.documents.updateById`

There is no document get-by-ID function yet.

## Database model

`documents`

- `_id`
- `_creationTime`
- `title`
- `initialContent`
- `ownerId`
- `roomId`
- `organizationId`

Indexes: `by_owner_id`, `by_organization_id`, `search_title`.

## Environment/configuration requirements

- Separate Clerk/Convex environments for development and production.
- `CONVEX_DEPLOYMENT`
- `NEXT_PUBLIC_CONVEX_URL`
- `NEXT_PUBLIC_CONVEX_SITE_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- Convex Clerk JWT issuer domain/application configuration
- Image storage configuration if image upload is implemented

Never expose the Clerk secret or deployment credentials in client-side/public variables.

## Remaining task dependencies

1. Lint fix is independent and should be first.
2. Owner authorization (`T02`) is prerequisite to secure listing and sharing.
3. Get-by-ID (`T03`) depends on owner authorization.
4. Persistence (`T04`) depends on get-by-ID.
5. Editor title (`T05`) depends on get-by-ID/persistence.
6. Search (`T07`) depends on owner authorization.
7. Template content (`T08`) depends on persistence.
8. Sharing (`T18`) depends on secure owner/organization access.
9. Tests (`T16`) depend on all core mutations/routes being complete.
10. Deployment (`T27`) depends on P0/P1 work and tests.

## Important technical decisions and constraints

- Convex is both the data layer and backend; do not introduce a REST backend unless there is a clear requirement.
- Any document content format must be consistent across loading, autosave, export, and templates. JSON is already available from TipTap, but the storage format must be deliberately chosen.
- `initialContent` exists in the schema and create mutation but is not used by the editor.
- `roomId` and `organizationId` imply future collaboration/sharing but no access-control implementation currently exists.
- Do not treat `organizationId` presence as proof of sharing until a membership/authorization model is implemented.
- Search must use owner/organization filters plus search text.
- Mutations must return or surface errors clearly.
- Fixed editor dimensions should be refactored into responsive layout only after persistence is stable.
- No production readiness claim is supportable until auth isolation, persistence, lint/build, tests, and deployment monitoring are complete.
