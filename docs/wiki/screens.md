# Screens & Navigation

> All screens, navigation hierarchy, and deep link paths. See [Architecture](./architecture.md) for context.

## Navigation Hierarchy

```
AppNavigator (Native Stack Navigator)
│
├── OnboardingScreen              # First-run onboarding flow
├── QuickSetupScreen              # GitHub repository setup from Settings
├── MainTabs (TabNavigator)       # Bottom tab navigator (5 tabs)
│   ├── HomeTab → HomeScreen
│   ├── NotesTab → NotesListScreen
│   ├── ExploreTab → ExploreScreen
│   ├── TodosTab → TodoListScreen
│   ├── SettingsTab → SettingsScreen
│   └── CanvasList → CanvasListScreen  (hidden tab)
│
├── NoteEditorScreen              # Stack screen — note/:noteId
├── CanvasEditorScreen            # Stack screen — canvas/:canvasId
├── ChatThreadListScreen          # Stack screen — chat
├── ChatScreen                   # Stack screen — chat/:threadId
├── AgentBridgesScreen           # Stack screen — agents (pairing links: agents/pair)
├── SyncStatusScreen             # Stack screen
├── AddReminderScreen            # Stack screen
├── TemplateManagerScreen        # Stack screen
├── RenderStyleSettingsScreen    # Stack screen
├── RenderStyleEditorScreen      # Stack screen
├── GraphViewScreen              # Stack screen
├── PaywallScreen                # Stack screen (interstitial or direct)
├── ThoughtDumpScreen            # Stack screen — thought-dump
├── ImageViewerScreen            # Stack screen
├── FileViewerScreen             # Stack screen
├── PdfViewerScreen              # Stack screen
├── VideoViewerScreen            # Stack screen
├── ExploreCommitScreen          # Stack screen
├── ExploreDiffScreen           # Stack screen
├── ExploreFileScreen            # Stack screen
├── ExploreRepoInfoScreen        # Stack screen
├── ExploreIssuesScreen          # Stack screen
├── ExplorePullRequestsScreen    # Stack screen
└── NeumorphicGallery            # __dev__/neumorphic (dev only)
```

## Deep Linking

GitNotēs uses the custom scheme `gitnotes://` for deep links.

### URL Structure

| Route | URL Pattern | Example |
|-------|------------|---------|
| Note | `gitnotes://note/:noteId` | `gitnotes://note/1699876543-abc123` |
| Canvas | `gitnotes://canvas/:canvasId` | `gitnotes://canvas/1699876543-def456` |
| Todos | `gitnotes://todos` | `gitnotes://todos` |
| Chat thread list | `gitnotes://chat` | `gitnotes://chat` |
| Chat thread | `gitnotes://chat/:threadId` | `gitnotes://chat/1699876543-ghi789` |
| Coding agents | `gitnotes://agents` | `gitnotes://agents` |
| Pair a bridge | `gitnotes://agents/pair?url=&token=&name=` | `gitnotes://agents/pair?url=wss%3A%2F%2Fbox.ts.net&token=…` (opens a confirm step; never auto-saves) |
| Home | `gitnotes://home` | `gitnotes://home` |
| Notes list | `gitnotes://notes` | `gitnotes://notes` |
| Explore | `gitnotes://explore` | `gitnotes://explore` |
| Settings | `gitnotes://settings` | `gitnotes://settings` |
| Thought dump | `gitnotes://thought-dump` | `gitnotes://thought-dump` |

> **Note:** Tab bar screens (Home, Notes, Explore, Todos, Settings) ARE reachable via `gitnotes://home`, `gitnotes://notes`, etc. Universal links (`https://gitnotes.app/...`) require associated domains entitlement configuration — see [Architecture](./architecture.md).

### Actual Route Param Types

The canonical route param types are in `src/navigation/types.ts`:

| Screen | Route Param Type |
|--------|-----------------|
| `NoteEditor` | `{ noteId?, format?, initialTitle?, initialContent?, initialTags?, repo?, branch?, folderPath?, anchor? }` |
| `CanvasEditor` | `{ canvasId?, canvasWidth?, canvasHeight?, canvasTitle? }` |
| `ChatScreen` | `{ threadId: string }` |
| `AgentBridges` | `{ pair?, url?, token?, name? }` |
| `ThoughtDump` | `{ openVoiceOnMount? }` |
| `Explore` | `{ repoId? }` |
| `ExploreDiff` | `{ repoId: string; path: string }` |
| `ExploreCommit` | `{ repoId: string; commitId: string }` |
| `ExploreFile` | `{ repoId: string; path: string }` |
| `ConflictResolve` | `{ repoId: string; path: string }` *(`ConflictResolveScreen`, opened per file from `ExploreConflictScreen`)* |
| `PdfViewer` | `{ owner: string; repo: string; branch?; path: string; title? }` |
| `QuickSetup` | `{ oauthState?: string | null }` |

## Screens

### HomeScreen

**Purpose:** Dashboard with quick access to recent notes, daily quote, and sync status.

**Key components:**
- `BentoRecent` — bento-grid layout of recent notes
- `DailyQuoteCard` — philosopher quote from `DailyQuoteService`
- `QuickAccessShelf` — pinned/favorite notes
- `FloatingGitButton` — floating sync button
- `PrivacyNoticeCallout` — next-launch notice for material privacy-policy changes, shown once per policy version

---

### NotesListScreen

**Purpose:** Browse and search all notes in the selected repo/folder.

**Key components:**
- `NoteCard` — note preview card with title, excerpt, tags, color
- `NotesFilterModal` — filter by folder, tag, color, date
- `NotesViewModePicker` — list vs grid view toggle
- `ActiveFilterStrip` — shows active filters
- `BulkActionBar` — bulk delete, move, tag operations

**Navigation:** Tapping a note → `NoteEditorScreen`. Long-press → context menu.

---

### NoteEditorScreen

**Purpose:** Full note editing with toolbar, tag input, and AI assist.

**Key components:**
- `NoteEditorForm` — main editor (Markdown input)
- `EditorToolbar` — formatting toolbar (bold, italic, heading, list, code)
- `EditorHeader` — title input, folder breadcrumb
- `MarkdownBody` — rendered Markdown preview pane
- `TagInput` — tag editor
- `BacklinksSection` — notes that link to this note
- `FloatingAIButton` — AI assist trigger
- `NoteHistoryModal` — read-only Git history browser (bottom sheet)

**States:** Editing, Preview, Split (edit + preview side-by-side)

**History Feature:**

The `NoteHistoryModal` is accessible from both Preview mode (`NoteViewer`) and Edit mode (`EditorToolbar`). It displays a read-only view of the note's committed Git history without mutating HEAD, the working tree, or the sync queue.

**Entry points:**
- **Preview mode:** History icon button in `NoteViewer` header (visible only for eligible notes)
- **Edit mode:** History button in `EditorToolbar` (visible only for eligible notes)

**Eligibility:** A note is eligible for history viewing if it:
- Has a `filePath` (saved to Git, not a new note)
- Has a `repo` (clone-mode note)
- Has a `branch` (branch information available)
- Is not a PDF note

**Behavior:**
- Shows only commits affecting the note's current `filePath` on the active/recorded branch, newest first
- Displays a horizontal gesture slider with revision cards for browsing
- Selecting a revision loads and displays the exact file content at that commit (read-only, selectable text)
- Edit is disabled while viewing history; Close remains enabled
- A non-blocking notice appears when the editor has unsaved changes
- Pagination/load-more for histories beyond the initial window
- Closing the modal preserves all editor state (content, branch, HEAD, unsaved changes)

**Ineligible notes:** New notes, local-only notes, PDF/binary notes, and notes without repository/branch identity show no history button.

**No restoration:** The history feature is read-only. It does not implement restore, revert, checkout, diff editing, or any mutation of Git state.

---

### TodoListScreen

**Purpose:** Browse, filter, and manage todos.

**Key components:**
- `TodoCard` — todo with checkbox, title, due date, tags
- `TodoEditorModal` — create/edit todo
- `KanbanBoard` — To do, In progress and Done columns (Pro); shows the same searched, filtered and sorted todos as the list, and moves a todo between columns
- `TodosListHeader` — search field and sort order

---

### CanvasListScreen

**Purpose:** Browse all canvas documents.

**Key components:**
- `CanvasThumbnail` — grid thumbnail of canvas
- `CanvasPreview` — preview on tap
- `CanvasPickerModal` — embed canvas picker in note editor

**Navigation:** Tapping → `CanvasEditorScreen`

---

### CanvasEditorScreen

**Purpose:** Infinite canvas with tile-based layout, drawing, and AI vision.

**Key components:**
- Sparse tile canvas (handled by native Skia/canvas layer)
- `AtlasComposer` — tile composition
- `HotspotGrid` — tappable regions
- AI vision toolbar (OCR, object detection)

---

### ChatScreen

**Purpose:** Chat with an in-app AI model (with note/repo context) or a coding agent on the user's computer. Driven entirely by `useChatSession(threadId)`; see [Coding Agents & Chat Runtime](./agent-bridge.md).

**Key components:**
- `ChatTimelineList` — FlashList v2 transcript built by the pure `buildTimeline` (`components/chat/timeline.ts`): prompts, replies, thoughts, plans, notices, timestamp dividers after 30-minute pauses, one folded `WorkLine` per run of consecutive tool calls, open approvals placed right after the work that asked, and queued prompts last. Follows the tail only while the user is near the bottom; "jump to latest" and "Needs you" pills
- `ChatMessageBubble` — user prompt as a trailing raised bubble, assistant text as unboxed markdown; `ThoughtBlock`, `PlanCard`
- `WorkLine` — "Ran 2 commands · Edited 1 file" summary that expands to `ToolCallCard` steps (status, args, result, diffs)
- `PermissionCard` — inline approval/needs-you row (agent `session/request_permission` and model tool confirmations)
- `LiveLine` — the single status line above the composer while a turn runs (working / waiting for you / connection state, elapsed time, stop)
- `ChatInputBar` — raised composer: attach menu (notes, images), voice, config chips (model / effort / mode, `ConfigOptionsMenu`), agent slash-command palette (`available_commands_update`), `@` file-mention palette (bridge `fs-search`), send / stop; sending during a turn queues the prompt (`queuedPrompts` on the session; retry/cancel rows in the timeline)
- `MissionControlSheet` / `MissionControlContent` (`components/chat/mission/`) — needs-you, plan, changes (diffs aggregated by path), activity and status, derived from the transcript by `selectMission`. Docks as a 340pt side inspector at widths of 900pt and up, bottom sheet otherwise
- `MessageActionSheet` (edit & resend, regenerate, copy), `TextPromptModal`, `ContextPickerModal`

**Turns survive navigation:** a turn runs in its `ChatSession`, not in the screen; leaving mid-stream keeps it running. Tool rounds are bounded by `MAX_TOOL_ROUNDS` and each tool call by `TOOL_EXECUTION_TIMEOUT_MS`.

---

### AgentBridgesScreen

**Purpose:** Pair and manage `gitnotes-bridge` hosts (add by pairing link or URL + token with a host confirmation step, rename, remove, live status). Also hosts the new-chat picker (`NewChatPicker`): AI model, or agent → workspace.

---

### ChatThreadListScreen

**Purpose:** List all chat threads (model threads from the chat repo and device-local agent threads, with an agent badge).

**Key components:**
- `ChatThreadCard` — flat row with live status (working / needs you / error) from the session registry, preview, agent badge, timestamp; sections come from `threadSections.ts` (Needs you, agents by workspace folder, Chats, Demo) and a search field filters them
- `ChatThreadContextMenu` — delete, rename thread
- Two-pane layout at window width >= 900: the list (360pt) on the left, `ChatConversation embedded` on the right; selecting a row sets local state instead of navigating, and the selected `ChatThreadCard` is highlighted. Below 900 rows navigate to `ChatScreen`.
- First-run nudge: while no agent thread exists a dismissible banner (remembered in `@gitnotes:agentGuideDismissed`) opens `BridgeSetupGuide`, the same bottom sheet reachable from the `AgentBridgesScreen` header and the new-chat picker when no bridge is paired. It explains install / run / pair, the Tailscale / LAN / tunnel routes, and runs `probeBridge` diagnostics (reachable, protocol, agent availability, advertised `features`).

---

### ExploreScreen

**Purpose:** Git repository explorer — view commits, diffs, files, branches, and pull requests. Branch-aware: shows the active checked-out branch from `activeBranchStore`, and all branch operations are routed through `GitBranchCoordinator` for checkout safety.

**Wraps ExploreScreen** — gates mutation operations during branch checkout via `CheckoutSafetyProvider`. Components inside can call `useCheckoutSafety()` to access checkout state and show blocking overlays.

**Git → Branches ownership:** The Explore tab (Git UI) is the sole authority for branch operations. The Git tab owns all branch state — no external UI (note editors, sync services, or other tabs) may trigger or control branch switches. Note editing never triggers implicit branch switches.

**Branch UI:** Only the Explore screen exposes branch selection. No branch selector exists in the note editor or elsewhere. When checking out a remote branch, GitBranchCoordinator fetches the remote ref first and retries checkout locally.

**Sections:**
- `FilesSection` — repo file tree
- `ChangesSection` — unstaged/staged changes in working tree
- `StagingSection` — staged files ready to commit
- `CommitsSection` — recent commit history
- `BranchesSection` — local and remote branches; checkout via `GitBranchCoordinator`
- `RemotesSection` — configured remotes
- `ConflictsSection` — unresolved merge conflicts
- `PullRequestsSection` — open PRs (GitHub only)
- `IssuesSection` — repo issues (GitHub only)
- `RepoInfoSection` — repo metadata (name, URL, branch, ahead/behind)

---

### ExploreCommitScreen

**Purpose:** View a single commit — message, author, changed files, diff.

**Route params:** `{ repoId: string; commitId: string }`

**Navigation:** Tapped from `ExploreScreen` commit list.

---

### ExploreDiffScreen

**Purpose:** View diff between two commits or branch state.

**Route params:** `{ repoId: string; path: string }` — `path` is the file path

**Navigation:** Tapped from `ExploreScreen` changes list.

---

### ExploreFileScreen

**Purpose:** View and edit a file from the local working tree.

**Route params:** `{ repoId: string; path: string }`

**Navigation:** Tapped from `ExploreScreen` file tree.

**Preview and Edit modes:** Eligible text files show a Preview/Edit toggle in the header. Preview renders the file with a format-appropriate viewer; Edit exposes a plain-text multiline editor.

**Eligible files:** Markdown (`.md`, `.markdown`), Neorg (`.norg`), Org (`.org`), JSON (`.json`), and code files with recognized extensions (TypeScript, JavaScript, Python, Go, Rust, Swift, Java, Kotlin, C, C++, C#, Ruby, PHP, Lua, Shell, CSS, SCSS, LESS, HTML, XML, SVG, SQL, GraphQL, Protobuf, TOML, INI, YAML, Dockerfile, Makefile, `.dockerignore`, `.gitignore`, and others). Files with no recognized extension fall back to plain selectable text.

**Read-only files:**
- Images, PDFs and videos — opened in their own viewer.
- Other binary files (archives, etc.) — shown with a "Binary file" message, no preview or edit control.
- LFS pointer files — shown with an "LFS pointer" message, no preview or edit control.

**Supported renderers:**
- Markdown → `react-native-marked` with frontmatter stripped.
- Neorg → `NeorgContentParser` + `StructuredRenderer`; wiki-link navigation preserved.
- Org → `OrgContentParser` + `StructuredRenderer`; wiki-link navigation preserved.
- JSON → `JsonRenderer` with formatted tree view.
- Code → regex tokenizer with syntax colors, line numbers, copy action, and theme-aware styling. Files larger than 256 KiB of UTF-8 content bypass tokenization and render as selectable plain text in Preview mode; Edit mode remains available for saving changes.
- Plain/unknown → selectable `Text` with no tokenization.

**Save behavior:** Save writes raw UTF-8 content directly to the working tree via `WorkingTreeDocumentService.update()` without staging, committing, or pushing. The file appears as an unstaged modification in the Git workspace. User reviews, stages, commits, and pushes from the existing Git workspace. The `WorkingTreeDocumentService` 5 MiB write guard is unchanged.

**No LSP:** This screen does not include a language server, LSP client, autocomplete, diagnostics, hover information, go-to-definition, references, rename, or formatting. The `FileLanguage.language` field is a stable forward reference for a future LSP service descriptor but no LSP behavior is wired.

**Controls:** Back button (top-left), Preview/Edit toggle (top-right, when eligible), Cancel and Save buttons (visible in Edit mode only, top-right). Dirty state triggers a discard confirmation before navigating away. Saving while a branch checkout is in progress is blocked.

---

### FileViewerScreen

**Purpose:** View a file from a remote GitHub repository (read-only). Content is fetched via `GitHubService.getFileContent()` and rendered with the shared `FileContentRenderer`. No editing, staging, or commit operations are available.

**Route params:** `{ owner: string; repo: string; branch?: string; path: string; title?: string; size?: number }`

**Navigation:** A remote file viewer accessible from GitHub browsing flows. Wiki-links inside rendered Neorg/Org content navigate to another `FileViewerScreen` instance. (This is distinct from `ExploreFileScreen` which handles local working-tree files; `ExploreScreen` Files section routes local files to `ExploreFile` and PDFs to `PdfViewer`.)

**Supported renderers (same as `ExploreFileScreen` preview):** Markdown (`react-native-marked`), Neorg (`NeorgContentParser` + `StructuredRenderer` with wiki-link navigation), Org (`OrgContentParser` + `StructuredRenderer` with wiki-link navigation), JSON (`JsonRenderer`), code (regex tokenizer with syntax colors and line numbers), and plain selectable text for unknown or oversized content.

**Read-only:** No Preview/Edit toggle, no save button, no mutation on row tap. Navigating away is instant with no discard prompt.

**No LSP:** No language server, autocomplete, diagnostics, or code intelligence. Same `FileLanguage.language` forward reference as `ExploreFileScreen` with no LSP wiring.

---

### SettingsScreen

**Purpose:** App settings hub.

**Sections:**
- Account management (`AccountsContext`)
- GitHub connection (`GitHubAuthContext`)
- Theme selection (`ThemeContext`)
- App icon selection — choose between Default (base), Neon, Grayscale, or Gold launcher icons via `AppIconService`; persisted locally via AsyncStorage; available on iOS and Android; web shows unavailable
- Sync settings (`ForegroundSyncSettings`)
- Notification preferences
- Pro/paywall access (`PaywallScreen`)
- Biometric lock toggle (`BiometricLockContext`)
- Language (i18n)

**Add repository by SSH URL:** the Add repository sheet has an **Add a repository by SSH URL** entry that opens `SshRepoModal` (URL, pasted private key, optional passphrase). See [SSH Remotes](./ssh-remotes.md).

**Quick Setup:** A dedicated Quick Setup section directly beneath Accounts starts the GitHub repository setup flow without requiring users to restart onboarding.

**Appearance (UI Style) selector:**

`SettingsContent.tsx` exposes a grouped UI style picker under the Appearance section. Theme rows are data-driven via `src/components/settings/styleOptions.ts`, which mirrors the pattern established by `referralAppIcons.ts`. The three localized subsection headers are `settings.styleGroups.default`, `settings.styleGroups.pro`, and `settings.styleGroups.referralRewards`.

Group structure and entitlement model:

| Group | Options | Access |
|-------|---------|--------|
| Default | Basic (`flat`), Neo-Brutalist (`neo-brutalist`) | Free for all users |
| Pro | Neumorphic (`neumorphic`), Retrofuturistic (`retrofuturistic`) | Pro only (paywall for free users) |
| Referral Rewards | Terminal Mono (`terminal-mono`), CRT Green (`crt-green`), Developer Desk (`developer-desk`) | Server-authoritative unlock via `RewardEntitlementService.isUnlocked(rewardKey)` — see `REFERRAL_REWARD_CATALOG` in `src/types/worker.ts` for milestone mapping (milestones 3, 10, 20 respectively) |

Behavior:
- Default styles call `setStyle()` directly on press.
- Pro styles call `promptProUpgrade()` when `isPro === false` (paywall); call `setStyle()` when Pro.
- Referral styles call `onOpenRewardCatalog` when `RewardEntitlementService.isUnlocked(rewardKey)` is false; call `setStyle()` when the server confirms unlock. Pro status alone does not bypass referral gating.
- A lock icon is shown on Pro and Referral options when their respective entitlement is not satisfied.
- The selected style is persisted to `@gitnotes:style` via `ThemeContext.setStyle()`.

---

### SyncStatusScreen

**Purpose:** Detailed sync status — pending changes, last sync time, push/pull controls.

**Navigation:** From `SettingsScreen` or floating git button.

---

### OnboardingScreen

**Purpose:** First-run setup for new users, with standard provider configuration and direct GitHub connection from the welcome step. It opens with an audience question (`AudiencePicker`: "Are you a technical user?") that picks one of two flows and, at the same time, the app's wording (see Plain language below).

**Welcome actions:** `Connect to GitHub` starts the OAuth flow immediately. `Custom Setup` advances to the provider and token configuration path. Quick Setup is not embedded in first-run onboarding.

**Everyday flow** (user answered "No, I'm new to this"): `EverydayIntro` (what the app is, three plain points, link to the beginner guide) → `EverydayStorage` (explains a "storage service"; `Continue with GitHub` runs the OAuth flow, `Create a free GitHub account` opens github.com/signup, `Use GitLab, Gitea or another service` goes to the token step, `Help me choose` opens the guide) → the same five tour pages → Pro summary. Its footer button skips the optional token step. Back from the first step returns to the audience question. The step indices are computed from the choice (`STORAGE_STEP` is `-1` in the technical flow).

**Plain language:** the answer is stored in `useLanguageStyleStore` (`plainLanguage`, `chosen`; AsyncStorage key `@gitnotes:plain_language`). It is hydrated in `App.tsx` before onboarding renders; the picker only shows while `chosen` is false, which also keeps it from reappearing when the screen remounts after the OAuth callback. Settings → Reset onboarding clears `chosen` so the question is asked again. Settings → Wording → *Plain language* switches the wording at any time.

**Guides:** the onboarding intro, storage and token steps, the Pro summary, each Settings group that a guide explains (a help icon beside the group title: Quick setup, Repositories, Accounts, Sync, Sync engine, Templates, Publish site, AI, Providers and Wording), Settings → Help & guides (the guide index), the conflict resolver header and the connect-host modal link to `https://gitnotes.org/guides/<slug>` through `openGuide`/`GuideLink` (`src/utils/guides.ts`). The slug list lives in `GUIDE_SLUGS` and must match the pages on the landing site.

**Flow (technical):** Welcome → Connect a Git Host → five tour pages → Pro summary. A fixed header holds Back and Skip; a fixed footer holds the progress pills (`OnboardingProgress`) and the primary button, so they stay reachable on long pages. Step indices are derived from `TOUR_PAGE_IDS`, so adding a page needs no index changes.

**Tour pages** (`src/components/onboarding/`): each page is a `TourPage` — a live demo card, then an eyebrow, title, body and icon-led points. Pages: `notes` (a note's edit → commit → push journey), `tabs` (the five tabs; the active tab's row is highlighted), `git` (the floating Git button: tap to review, hold to Stage / Commit / Push, colour legend), `ai` (the floating AI button: tap for a new chat, long-press for the hub), `capture` (thought dump, journal, canvases, templates, reminders, links). Pro-only features carry a PRO chip. The Git demo redraws the real button's three-arc ring with the same colours and states; the AI demo places its bubbles from `FLOATING_AI_HUB_ITEMS`, so the hub layout tracks the real one.

**Demos and motion:** demos are scripted loops driven by `useDemoStage`. With the OS Reduce Motion setting on, loops stop and each demo rests on a complete state (for example the Git ring fully armed).

**Copy:** English strings live in `tourCopy.ts` (`TOUR_COPY`) and are mirrored under `onboarding.tour.*` in `en.json`; a unit test keeps them identical. Other locales fall back to English for the tour. Everyday users see the plain rewrite of the same keys from `plainEnglish.json`; the technical wording is the default.

### QuickSetupScreen

**Purpose:** Dedicated GitHub repository setup launched from Settings. It is also the return target for OAuth callbacks started by this flow.

**Flow:** GitHub OAuth sign-in → editable private repo name (pre-filled from GitHub login as `gitnotes-<login>`) → private auto-initialized repository created via `POST /user/repos` with `{private:true, auto_init:true}` → clone of the new repo → one welcome note (`notes/welcome-to-gitnotes.md`) written locally through `noteStore.createNote()` → done. The welcome note is a local working-tree change subject to the normal stage/commit/push lifecycle, not a separate API upload. Errors (OAuth denial, name collision, 403, network failure) retain the appropriate retry step.

**Standard mode:** Provider picker (GitHub, GitLab, Gitea, Forgejo), then for GitHub: PAT / OAuth / GitHub App auth method selector. Non-GitHub providers use token entry with optional instance URL. After authentication, clone or skip. Then optional GitNotēs Pro promotion screen. Finally `HomeScreen`.

**Callback behavior:** OAuth callback (`gitnotes://oauth/callback`) is handled by `OAuthCallbackScreen`. The callback reads `pendingOAuthFlows.returnTo` and navigates back to either `OnboardingScreen` or `QuickSetupScreen`, preserving the OAuth state so the initiating screen consumes the matching result. Settings-launched OAuth continues to return to Settings.

---

### PaywallScreen

**Purpose:** Pro subscription purchase UI.

**Components:**
- `PaywallPlanGrid` — monthly/yearly/lifetime plan cards
- `PaywallFeatureGrid` — feature comparison (free vs Pro)
- Purchase flow handled by `RevenueCatService`
- Restore purchases button

---

### GraphViewScreen

**Purpose:** Note/wiki-link graph visualization.

---

### RenderStyleSettingsScreen / RenderStyleEditorScreen

**Purpose:** Configure how notes are rendered (Markdown, rich text, plaintext).

---

### PublishSiteScreen / SiteThemeEditorScreen / SitePreviewScreen

**Purpose:** Pro-only flow that turns notes into a themed static website and exports it as a ZIP. All three call `useProScreenGuard()`; the Settings row (`settings.button.publish-site`) shows a lock and the upgrade prompt for Free users. Routes: `PublishSite`, `SiteThemeEditor`, `SitePreview` (no deep links).

- **PublishSiteScreen** — site details, header links, note checklist, hosting guides, Preview and Export ZIP actions.
- **SiteThemeEditorScreen** — live preview pinned on top; presets, colors, typography, layout, page details, custom CSS.
- **SitePreviewScreen** — full-screen sandboxed preview (sample content when no notes are selected).

See [Site Publishing](./site-publishing.md).

---

### TemplateManagerScreen

**Purpose:** Create and manage note templates.

**Key components:**
- `TemplateListItem` — template preview
- `TemplateEditorModal` — create/edit template

---

### ThoughtDumpScreen

**Purpose:** Rapid capture mode — voice or text input that dumps into a note as stream-of-consciousness.

**Flow:** User talks/types → captured as draft note → saved to selected repo.

---

### ImageViewerScreen / PdfViewerScreen / VideoViewerScreen

**Purpose:** Full-screen viewer for attachments, opened from the `ExploreScreen` Files section (PDF notes also open from the Notes list and Home).

**Source:** `useRepoFile` returns the file from the clone, so every host and offline use works. Only a GitHub repository without that file on disk falls back to a download.

**Supported formats:**
- Images: JPEG, PNG, GIF, WebP, HEIC
- PDF: multi-page PDF renderer
- Video: MP4, MOV (native playback)

---

### BiometricLockScreen

**Purpose:** App lock screen shown on startup when the persisted lock is enabled or when the app returns from background after the configured timeout.

**Trigger:** `BiometricLockContext` — enabled in settings.

**Authentication:** The first biometric attempt starts automatically when the locked overlay appears and biometrics are available. The Unlock button remains available to retry after cancellation or failure.

---

## See Also

- [Navigation types](../../navigation/types.ts) — TypeScript type definitions for route params
- [Architecture](./architecture.md) — Context
