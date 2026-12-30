# Services Reference

> Every service file in `src/services/` catalogued with its purpose. Grouped by domain. See [Architecture](./architecture.md) for how these fit together.

## Git / Clone Operations (`src/services/git/`)

### Host Services

| File | Purpose |
|------|---------|
| `GitHost.ts` | Core host interface — abstract interface defining clone/push/pull/fetch/commit operations. All host services implement this. |
| `GitHubHostService.ts` | GitHub-specific implementation of GitHost. Handles GitHub API authentication, rate limits, and GitHub-specific sync logic. |
| `GitLabService.ts` | GitLab-specific implementation of GitHost. Handles GitLab API authentication and GitLab sync logic. |
| `GiteaLikeHostService.ts` | Gitea/Forgejo implementation of GitHost. Handles Gitea-compatible API authentication and sync logic. |
| `HostService.ts` | Factory/registry for GitHost implementations. Resolves which host service to use based on repo URL. |
| `activeHost.ts` | Tracks the currently active host service for the selected repository. |
| `sshRemote.ts` | Pure helpers for arbitrary-host SSH remotes: URL parsing, `owner/repo` path mapping, decoding native host-key and key-import errors. See [SSH Remotes](./ssh-remotes.md). |
| `sshCredentials.ts` | Builds the SSH credential (stored key + pinned host key) for a repo on every git operation. |
| `repoAuth.ts` | `lacksGitHubLogin` / `canSyncAnyRepository`: the only GitHub-auth gates. GitLab, Gitea, Forgejo and SSH repositories sync with their own credential and never need a GitHub login. |
| `hostTokenStorage.ts` | Keeps the GitLab / Gitea / Forgejo session token in the Keychain / Keystore and moves plain-text copies left by versions up to 1.9.3. |
| `sshTrust.ts` | Trust-on-first-use for SSH host keys: pinned-fingerprint check, user prompt, de-duplicated across concurrent operations. |

### Core Git Operations

| File | Purpose |
|------|---------|
| `CommitService.ts` | Creates git commits with metadata (author, message, timestamp). Handles commit message generation. |
| `GitFsService.ts` | Git filesystem operations — read/write files in working tree, list directory contents. |
| `LocalGitWriter.ts` | Writes changes to the local working tree and stages them for commit. Coordinates with CloneSyncService. |
| `GitSyncGate.ts` | Gate/keeper that prevents concurrent sync operations. Ensures push/pull don't race each other. |
| `lfs.ts` | Git LFS (Large File Storage) support — tracks LFS pointers, handles LFS file uploads/downloads. |
| `gitHttp.ts` | Low-level HTTP transport for Git smart protocol over HTTP/HTTPS. |

### Branch & Repo Management

| File | Purpose |
|------|---------|
| `GitBranchCoordinator.ts` | State machine for checkout safety in Git-tab. Enforces idle-state invariant: no staged/modified files block checkout, mutations rejected during checkout-running state. Coordinates with `GitSyncGate` for cycle acquisition, pauses non-active queue items after checkout, and emits the branch content-refresh event. |
| `activeBranchStore.ts` | Tracks the active checked-out branch per repository. Reconciles persisted state against local HEAD on every read; marks stale when HEAD differs from persisted value. Git-tab checkout is authoritative app-wide. |
| `resolveBranch.ts` | Resolves which branch to sync to based on repo config, user preference, and conflict state. Re-exports from `branchResolver.ts`. |
| `RepoRemovalCascade.ts` | Handles complete removal of a cloned repository — deletes files, clears caches, removes from store. |
| `RepoAccessPreflight.ts` | Pre-flight checks before granting access to a repo — verifies credentials, permissions, API availability. |

#### Branch Model

GitNotēs uses a **centralized branch model** for clone-mode repositories:

- **Git → Branches ownership.** The Explore tab (Git UI) is the sole authority for branch operations. No external UI (note editors, sync services, or other tabs) may trigger or control branch switches. Only `GitBranchCoordinator.checkout()` transitions HEAD.
- **One active checked-out branch per clone.** All other services read branch state from `activeBranchStore`.
- **No external branch UI.** Branch selection exists only in the Explore screen. Note editors and sync services have no branch controls.
- **Remote checkout behavior.** When checking out a remote tracking branch (e.g., `origin/feature`), `GitBranchCoordinator.checkout()` first fetches the remote ref if the local checkout fails with "ref not found", then retries. This enables seamless remote-to-local branch checkout.
- **Retained internal branch identity.** Queue items preserve full `branch` identity in their payload. On branch switch, `pauseAllExcept(activeRepoId, activeBranch)` pauses all non-active-branch items, preventing cross-branch sync drift.
- **Operation state/locking.** `GitBranchCoordinator` maintains a state machine (`idle | checkout-running | mutation-running | failed`). Mutations (stage, commit, discard) are rejected while `checkout-running`; checkout is rejected when files are staged/modified/conflicted.
- **Queue pause semantics.** `NoteSyncQueueService` tracks `{ repoId, repoPath, branch }` on every queue item. On branch switch, all non-active-branch items are paused; only the active branch's pending items drain.

### Sync & Recovery

| File | Purpose |
|------|---------|
| `recovery.ts` | Pushes, and recovers from a rejected push or from objects missing in the clone. Those are restored from a fresh clone; the damaged one is never replaced, since unpushed commits and uncommitted files exist only there. |
| `syncFailure.ts` | Classifies sync failures (network, auth, conflict, corruption) and routes to appropriate recovery. |
| `SyncTiming.ts` | Timing/throttling for sync operations — enforces minimum intervals between pushes, debounces rapid changes. |
| `StrandedCommits.ts` | Detects commits that exist in the local repo but are not connected to the current branch head. |
| `MultiRepoGitOps.ts` | Coordinates sync operations across multiple repositories simultaneously. |
| `ManualSync.ts` | User-triggered manual sync (pull, push, full reload). Bypasses automatic sync triggers. |
| `DeleteFailures.ts` | Tracks and retries failed file deletions. Handles cases where delete fails due to permissions or lock. |
| `RetryDeleteFailure.ts` | Retries delete operations that failed due to transient errors (network timeout, file locked). |
| `DefaultsPolicy.ts` | Defines default sync policy when no per-repo override exists — default mode, push frequency, conflict behavior. |

### Migration & Progress

| File | Purpose |
|------|---------|
| `CloneMigrationService.ts` | Migrates old-style cloned repos to the current GitEngine format. Handles schema upgrades. |

## Canvas (`src/services/canvas/`)

| File | Purpose |
|------|---------|
| `AtlasComposer.ts` | Composes multiple canvas tiles into a single canvas document. Handles tile layout and z-ordering. |
| `CanvasVisionService.ts` | Vision/AI capabilities for canvas — OCR, object detection, smart tile placement. |
| `VisionCapabilityChecker.ts` | Checks device capability for vision features (ONNX runtime availability, memory). |
| `VisionResponseParser.ts` | Parses AI/vision model responses into structured canvas data (shapes, text, connections). |
| `HotspotGrid.ts` | Manages interactive hotspot grid on canvases — regions that trigger actions when tapped. |
| `AtlasEncoder.ts` | Encodes canvas data to/from the atlas format used for storage and transmission. |

## Documents (`src/services/documents/`)

> **Local-first architecture:** Files are the source of truth. `DocumentIndex` mirrors frontmatter metadata in SQLite for fast listing/search and document bodies in the `documents_fts` FTS5 virtual table.

| File | Purpose |
|------|---------|
| `DocumentService.ts` | Core local-first document service. Creates/reads/updates/deletes files with YAML-ish frontmatter (`---` delimiter). All note content is a plain file on disk. |
| `WorkingTreeDocumentService.ts` | Document operations scoped to the current git working tree. |
| `DocumentIndex.ts` | SQLite index of document metadata (id, title, folder, tags, timestamps) plus an FTS5 body index. Used for fast listing, folder tree and tag autocomplete. Nothing queries the body index; the Notes tab searches in memory. |
| `NoteHistoryService.ts` | Read-only data service for note Git history. Provides paginated file history and historical blob content without mutating the note store or Git state. Uses `GitEngine.fileHistory()` and `GitEngine.readBlobAtRef()` from the native Git module. |

## Note History (`src/services/note/`)

The `NoteHistoryService` and `useNoteHistory` hook provide read-only Git history browsing for committed clone-mode notes.

### Key types

```typescript
// Why a note is not eligible for history viewing
type NoteHistoryUnavailableReason =
  | 'NewNote'           // Note has no filePath (not yet saved to Git)
  | 'PdfNote'           // PDF notes are not supported
  | 'MissingRepo'       // Note has no repo (not a clone-mode note)
  | 'MissingBranch'     // Note has repo but no branch
  | 'NoRepositoryFound' // Could not find the repository in saved repos
  | 'ShallowClone';     // Repository was cloned with depth=1

// UI-facing state for the history view
type NoteHistoryState =
  | { status: 'idle' }
  | { status: 'unavailable'; reason: NoteHistoryUnavailableReason }
  | { status: 'loading' }
  | { status: 'ready'; entries: FileHistoryEntry[]; shallow: boolean; hasMore: boolean }
  | { status: 'empty'; shallow: boolean }
  | { status: 'error'; message: string };
```

### Key functions

```typescript
// Check if a note is eligible for history viewing
function getNoteHistoryEligibility(note: Note): NoteHistoryUnavailableReason | null

// Resolve Git identity for a note's history (throws if not eligible)
async function resolveNoteHistoryIdentity(note: Note): Promise<NoteHistoryIdentity>

// Load paginated file history
async function loadNoteFileHistory(
  identity: NoteHistoryIdentity,
  page: { limit: number; skip: number }
): Promise<{ entries: FileHistoryEntry[]; shallow: boolean; hasMore: boolean }>

// Load blob content at a specific commit
async function loadNoteBlobAtCommit(
  identity: NoteHistoryIdentity,
  commitId: string
): Promise<BlobReadOutcome>
```

### BlobReadOutcome

```typescript
type BlobReadSuccess = {
  kind: 'Content';
  content: string;  // decoded UTF-8 text
  oid: string;
  mimeType: string;
  truncated: boolean;
};

type BlobReadFailure = {
  kind: 'Error';
  errorKind: 'RefNotFound' | 'ShallowHistory' | 'PathNotFound' | 'BinaryContent' | 'TooLarge' | 'NativeUnavailable';
  message: string;
};

type BlobReadOutcome = BlobReadSuccess | BlobReadFailure;
```

### Behavior constraints

- **Committed history only:** Dirty editor content is never sent as history
- **Ephemeral blob state:** Closing/unmounting releases blob memory
- **No mutation:** Does not call checkout, reset, revert, or any ref mutation
- **Branch/file scoped:** Uses the note's recorded/active branch and current `filePath`
- **Pagination:** Deduplicates commits by ID, preserves newest-first order

## Sync (`src/services/`)

| File | Purpose |
|------|---------|
| `CloneSyncService.ts` | Clone mode sync — writes files to the local working tree without staging or committing. |
| `NoteSyncQueueService.ts` | Re-export stub — actual implementation is `src/services/git/NoteSyncQueueService.ts`. Queues note mutations when offline. Drains queue when connectivity returns. |
| `BackgroundSyncService.ts` | OS background task for sync — syncs when app is backgrounded, pulls from all repos at a minimum 30-minute interval. |
| `ForegroundSyncService.ts` | Active sync when app is in foreground — monitors file changes, triggers incremental sync. |
| `RepoFileSyncService.ts` | Syncs individual files to/from the repo — handles note files, attachment files, canvas files. |
| `RepoPullService.ts` | Pulls changes from remote through the native GitEngine into the local working tree. |

## GitHub Sync (`src/services/`)

| File | Purpose |
|------|---------|
| `NoteGitHubSyncService.ts` | Writes tags and color into the front matter of a note's file (`applyNoteTagsToContent`, `applyNoteColorToContent`). |
| `noteImageStorage.ts` | Copies images picked on the device into `images/` beside the note when it is saved (`storeNoteImages`), and inlines a note's images for publishing (`embedNoteImages`). |
| `TodoGitHubSyncService.ts` | Syncs todo items to GitHub issues/checklists. Maps todos to GitHub issue comments. |
| `CanvasGitHubSyncService.ts` | Syncs canvas data to GitHub — active clone-mode path using CloneSyncService.save(). Handles canvas file creation, updates, and deletion. |
| `TemplateGitHubSyncService.ts` | Syncs templates to GitHub — imports/exports note templates from the repo. |
| `ThoughtDumpService.ts` | Captures rapid thought dumps and syncs them as notes. Batch-optimized for quick capture. |
| `TemplateRepoPreferenceService.ts` | Stores per-repo template preferences in GitHub Gist or repo config. |
| `ThoughtDumpRepoPreferenceService.ts` | Stores per-repo thought dump preferences. |

## Parsers (`src/services/`)

| File | Purpose |
|------|---------|
| `NeorgParser.ts` | Parses `.norg` Neorg format notes into Note model. Handles todo items, headings, links. |
| `NeorgContentParser.ts` | Parses Neorg document content blocks (paragraphs, lists, quotes). |
| `OrgContentParser.ts` | Parses Org mode (`.org`) files into Note model. Handles org headlines, properties, deadlines. |
| `OrgInlineParser.ts` | Parses inline Org elements — bold, italic, code, links within Org documents. |

## AI (`src/services/ai/`)

| File | Purpose |
|------|---------|
| `providerFactory.ts` | Factory for AI providers (Anthropic, OpenAI-compatible, Apple Intelligence, Llama on-device, ChatGPT). Configures model defaults, rate limits, and token budgets. |
| `openrouterAuth.ts` | \"Sign in with OpenRouter\" (OAuth PKCE). Returns a user-owned API key that is saved as the `openrouter` OpenAI-compatible provider. The callback is `https://gitnotes.org/auth/openrouter` (in gitnotes-landing), which forwards to `gitnotes://oauth/openrouter` because OpenRouter does not redirect to custom schemes. |
| `chatgptSignIn.ts` | "Continue with ChatGPT": OAuth PKCE with a one-off callback listener on `127.0.0.1` (`react-native-tcp-socket`, so a native rebuild is required). |
| `chatgptSession.ts` | ChatGPT tokens in SecureStore: shared refresh, revocation on sign-out, model list. |
| `chatgptFetch.ts` | Adapts Responses requests to ChatGPT plan limits (`store: false`, always streamed, tools sent as an `additional_tools` input item). |
| `aiEntitlement.ts` | `canUseProvider()`: free users may use only the ChatGPT provider; every other provider needs Pro. |
| `providerAvailability.ts` | Probes provider availability — configured, credentials valid, quota remaining. |
| `config.ts` | AI service configuration — API base URLs, default models per provider. |
| `modelLimits.ts` | Token and rate limits per AI model. |
| `thoughtDumpIndexing.ts` | Indexes thought dumps for chat recall. |
| `AIMemoryIndexService.ts` | In-memory index for AI chat context. |
| `AIService.ts` (top level) | Model init + `streamChatEvents()`: typed `streamText().fullStream` parts (text, tool input/call/result), empty-body retry and `generateText` fallback. No string-encoded tool events. |
| Other AI services | Tool execution (`tools.ts`), system prompts (`systemPrompt.ts`), action execution (`actionExecutor.ts`). |

## Chat runtime (`src/services/chat/`)

| File | Purpose |
|------|---------|
| `types.ts` | `ChatEvent`, `ChatBackend`, `ChatRunInput`, `PermissionRequest`, `ChatSessionState/Actions`. |
| `reducer.ts` | Pure `applyChatEvent` folding events into `ChatMessage[]`. |
| `ChatSession.ts`, `sessions.ts`, `useChatSession.ts` | Per-thread runtime, registry, and React hook. |
| `threads.ts` | `createModelThread()`, `createAgentThread()`. |
| `storage/` | `RepoThreadStorage` (GitHub chat repo, wraps `ChatStorageService`) and `LocalThreadStorage` (AsyncStorage, agent threads). |
| `backends/modelBackend.ts` | AI SDK turn loop with bounded tool rounds and confirmation via `requestPermission`. |
| `backends/agentBackend.ts` | ACP agent turns through a bridge, including mid-turn reconnect and cold-start `resume`. |

## Agent bridge client (`src/services/agent/`)

| File | Purpose |
|------|---------|
| `BridgeConnection.ts` | WebSocket to `gitnotes-bridge`: auth, heartbeat, backoff reconnect with `resume`. |
| `AcpClient.ts`, `acpMapper.ts`, `acpTypes.ts` | JSON-RPC ACP client and `session/update` → `ChatEvent` mapping. |
| `agentConnections.ts` | One live agent connection per thread; session setup (`session/new` / `session/load`). |
| `bridgeApi.ts`, `bridgeSecrets.ts`, `pairing.ts` | Probe / list workspaces, token storage, `gitnotes://agents/pair` links. |

## Top-Level Services

| File | Purpose |
|------|---------|
| `AuthService.ts` | Handles app authentication (biometric, PIN). Manages auth state and lock screen. |
| `GitHubService.ts` | GitHub REST API client — read/write files, repos, issues, PRs, and more via the GitHub API. Implements `createRepository({ name })` which POSTs to `/user/repos` with `{ name, private: true, auto_init: true }` to create a private, auto-initialized repository for the authenticated user. Errors (401/403/422/transport) are re-thrown so callers can present appropriate recovery UX. |
| `AccountStorage.ts` | Secure account credential storage — SSH keys, tokens, host connections via SecureStore; managed by AccountStorage class |
| `AppIconService.ts` | Manages alternate app icon selection and persistence. Provides `hydrate()`, `current()`, `set()`, `setForTheme()`, `syncToTheme()`, `reset()`, and `isSupported()` for switching between Default, Neon, Grayscale, Gold, Terminal Mono, Amber Terminal, and Monochrome Grid launcher icons on iOS and Android. iOS registers each light/dark native variant as a simple single-image alternate icon; Android uses adaptive icon assets. The service stores only the logical selection under `@gitnotes:app_icon` and resolves the native variant from the active theme. On Android the variant only changes when the user picks an icon, because swapping it closes the app (`willCloseApp()` tells the settings screen when to warn first); the icon aliases run `AlternateIconActivity` (`plugins/withAlternateIconActivity.js`). Web/unsupported platforms return unavailable. All-user, no Pro gate. Three icons (Terminal Mono, Amber Terminal, Monochrome Grid) are earned via the referral battle pass. |
| `OnboardingService.ts` | Manages first-run onboarding flow — repo selection, initial clone, preferences. |
| `StorageService.ts` | Wraps AsyncStorage for app preferences and local settings. |
| `TelemetryPreferenceService.ts` | Persists the optional telemetry preference and exposes a fail-closed session gate. Missing preferences default to enabled only after a successful read; storage errors default to disabled, opt-out closes the in-memory gate before persistence, and an unsuccessful write leaves the choice disabled for the current session. |
| `TelemetryService.ts` | Loads Expo EAS Observe only after consent is hydrated, configures startup and React Navigation metrics, and sends only fixed app-open/Git-host aggregate events to the Worker. Telemetry failures never block app or Git operations. Release builds send diagnostics for all opted-in installations by default; verify the EAS event quota and billing controls before release because the app cannot enforce an account spend cap. |
| `RevenueCatService.ts` | RevenueCat SDK wrapper — configures StoreKit 2, handles purchases, entitlements, customer info. |
| `PushNotificationService.ts` | Registers for and handles push notifications from GitHub (PR mentions, sync alerts). |
| `NotificationService.ts` | Local notification scheduling and delivery — reminders, sync reminders, conflict alerts. |
| `DailyQuoteService.ts` | Serves the daily philosopher quote from `src/data/philosopher_quotes.json`. |
| `ChatStorageService.ts` | Persists model chat threads in the user's chat repo on GitHub, GitLab, Gitea or Forgejo (contents API per host; Gitea/Forgejo create with POST and update with PUT + `sha`, GitLab uses the repository files API with `last_commit_id`; non-GitHub credentials come from the connected host via `AccountStorage`) (agent threads use `LocalThreadStorage`). Classifies GitHub API errors into nine typed codes (`NETWORK_ERROR`, `SERVER_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `RATE_LIMITED`, `NOT_FOUND`, `INVALID_PAYLOAD`, `PARSE_ERROR`, `UNKNOWN`). Uses cached summaries as fallback only for transient network or 5xx errors, surfacing a warning with stale data. Auth errors (401/403), rate limits (429), and parse errors do not use cache. Branch-scoped via `chat-index-{owner}-{repo}-{branch}` cache key. |
| `BacklinksService.ts` | Computes and caches backlinks — notes that link to the current note via `[[wiki-links]]`. |
| `ExportService.ts` | Exports notes/canvases to PDF, plain text, JSON, or GitHub-flavoured Markdown. |
| `ShareService.ts` | Native share sheet integration — share notes via iOS/Android share UI. |
| `TemplateService.ts` | Manages note templates — create from template, template metadata, template storage. |
| `TierLimits.ts` | Enforces per-tier feature limits (free vs Pro). Checks entitlement before Pro features. |
| `PaywallAnalytics.ts` | Tracks paywall events in RevenueCat — impressions, purchase attempts, outcomes, restores. |
| `ReminderService.ts` | Creates, cancels and switches on or off note, folder, repo and tag reminders with their notifications. `create` keeps nothing and `setEnabled` leaves the reminder off when it cannot be scheduled, e.g. because notifications are not allowed. |
| `RenderStyleService.ts` | Manages render style preferences (markdown vs rich text vs plaintext). |
| `FeatureFlags.ts` | Feature flag provider — enables/disables features per user, cohort, or experiment. |
| `http.ts` | GitHub API axios instance — handles auth headers (Bearer token), timeouts (120s), and request auth overrides for the GitHub API. |
| `PrivacyNoticeService.ts` | Tracks which material privacy-policy version the user has already seen, so the in-app notice appears once per version. Persists the dismissal locally under `@gitnotes:privacy_notice`. `shouldShowNotice()` stays true while the stored dismissal version differs from `CURRENT_POLICY_VERSION`, and stays true when the read fails, so a storage problem can never hide a policy change. `dismissNotice()` records the current version; a failed write leaves the notice visible on the next launch. Consumed by `PrivacyNoticeCallout`. |

## Worker API — OAuth/App Boundary (`src/services/`)

> The OAuth and GitHub App boundary handles GitHub credential acquisition. OAuth UI is shipped and used in Simple onboarding; GitHub App installation is also available.

| File | Purpose |
|------|---------|
| `workerApi.ts` | Typed HTTP client for the Cloudflare Worker backend. Uses `EXPO_PUBLIC_GITNOTES_WORKER_BASE_URL` with production fallback `https://worker.gitnotes.org/api/v1`. |
| `GitHubOAuthService.ts` | GitHub OAuth PKCE flow — generates verifier/challenge, initiates via backend, opens authorization URL in system browser, exchanges codes, stores credentials. Default scope: `['read:user', 'user:email', 'repo']`. |
| `GitHubAppService.ts` | GitHub App installation flow — generates signed JWS handoffs, exchanges installation tokens, renews via one-time grant tokens. |

**Environment variables (from `.env.example`):**

| Variable | Purpose | Default |
|----------|---------|---------|
| `EXPO_PUBLIC_GITNOTES_WORKER_BASE_URL` | Worker API base URL, inlined into the app bundle at build time | `https://worker.gitnotes.org/api/v1` |
| `EXPO_PUBLIC_GITHUB_OAUTH_CLIENT_ID` | GitHub OAuth app client ID (public, non-secret) | — |

**Callbacks (fixed deep links):**
- OAuth: `gitnotes://oauth/callback`
- App: `gitnotes://app/callback`

### OAuth repository setup lifecycle

The direct GitHub welcome action and Settings Quick Setup use GitHub OAuth to create a private notes repository in one streamlined flow. The dedicated repository setup screen is `QuickSetupScreen`; standard onboarding only handles the direct connection and its normal setup steps:

1. **OAuth sign-in:** `OnboardingScreen` initiates OAuth with `returnTo: 'onboarding'`; `QuickSetupScreen` uses `returnTo: 'quick-setup'`. The pending flow is stored in `pendingOAuthFlows` keyed by state. `OAuthCallbackScreen` receives the deep link, calls `GitHubOAuthService.exchangeCode()`, stores the result in the pending flow, and routes back to the matching initiating screen with the state.
2. **Repository creation:** `GitHubService.createRepository({ name })` sends `POST /user/repos` with `{ name, private: true, auto_init: true }`. Errors (401/403/422/transport) are re-thrown so the UI can show appropriate recovery options.
3. **Clone:** `repoStore.addRepository()` registers and clones the canonical `owner/repo`.
4. **Welcome note:** `noteStore.createNote()` writes `notes/welcome-to-gitnotes.md` locally through the working-tree path. The note is a local working-tree change subject to the normal stage/commit/push lifecycle.
5. **Error recovery:** If repo creation fails with 422 (name collision), the user is returned to the name-entry step. If cloning fails, the created remote repo is retained so retry does not create a duplicate. If note seeding fails, the user is offered retry without re-creating the repo.

**Existing auth (unchanged):** Host connections (`AccountsContext`, `HostAuthContext`) use PAT-based `GitHubService.setToken()` / `AuthService.connectHost()`. PAT, OAuth, and GitHub App credentials coexist on the same host. SSH key and credential management is unchanged.

## Referral Battle Pass (`src/services/`)

### Referral Identity & Proof

| File | Purpose |
|------|---------|
| `ReferralIdentityService.ts` | Manages cryptographic installation ID (UUIDv4 via expo-crypto, stored in SecureStore) and builds `ReferralIdentityProof` for Worker API calls. Prefers GitHub OAuth token as primary identity; falls back to installation-only identity. Never sends tokens in request body. |
| `ReferralService.ts` | Manages referral deep-link URL parsing (`gitnotes://r/<code>`, `https://gitnotes.org/r/<code>`), pending code persistence (30-day TTL), first-repo eligibility state machine, and idempotent referral completion after first successful repository clone. |

### Reward Entitlements

| File | Purpose |
|------|---------|
| `RewardEntitlementService.ts` | Manages referral reward status — fetches from Worker API, caches locally (identity-scoped AsyncStorage), provides `isUnlocked(rewardKey)`, `getUnlockedThemes()`, `getUnlockedIcons()`. Server-authoritative: never grants entitlements locally. Identity-scoped cache prevents cross-account leakage. |

### Referral Rewards Catalog

Six milestone rewards unlock at referral counts:

| Milestone | Reward | Type |
|----------|--------|------|
| 1 | Terminal Mono | Alternate app icon |
| 3 | Terminal Mono | App theme |
| 5 | Amber Terminal | Alternate app icon |
| 10 | CRT Green | App theme |
| 15 | Monochrome Grid | Alternate app icon |
| 20 | Developer Desk | App theme |

Themes apply the GitNotes color scheme. Icons replace the launcher icon on iOS and Android.

### Review Prompt Service (`src/services/ReviewPromptService.ts`)

| File | Purpose |
|------|---------|
| `ReviewPromptService.ts` | Conservative native App Store / Play Store review prompting. Tracks `successfulSyncCount`, `notesCreatedCount`, first launch, and native prompt attempts. Enforces eligibility: >=3 syncs OR >=5 notes created, >=14 days since first launch, 90-day cooldown, max 3 native prompt attempts. Prompt is invoked automatically after meaningful usage events (sync complete, note created); a Settings action opens the store listing as fallback. The native `requestReview()` API returns void and never proves a review was submitted. |

**Review prompt policy:**
- Eligibility: `successfulSyncCount >= 3 OR notesCreatedCount >= 5` AND `>=14 days since first launch`
- Cooldown: 90 days between native prompt attempts
- Max native attempts: 3 (via `expo-store-review`); `requestReview()` returns void — submission is never confirmed
- Suppress during: onboarding, active sync, recent sync failure
- Fallback: `openStoreListing()` opens the platform store listing URL (also reachable from Settings at any time)
- No button-triggered prompt: expo-store-review prohibits calling `requestReview()` from a Settings button press; the prompt fires only after usage events

## Site Publishing (`src/services/site/`)

Pro-only static-site generation. Pure TypeScript apart from `siteExport.ts`; see [Site Publishing](./site-publishing.md) for the full design.

| File | Purpose |
|------|---------|
| `siteTypes.ts` | `SiteConfig` types and `normalizeSiteConfig` (validates every value that reaches CSS/HTML). |
| `siteThemes.ts` | Six presets, accent/preset application, contrast helper, font stacks. |
| `siteCss.ts` | `buildSiteCss(config)` — the generated `assets/style.css`. |
| `siteHtml.ts` | Markdown/Org/Neorg/JSON → HTML, `sanitizeHref`, `escapeHtml`. |
| `siteBuilder.ts` | `buildSite(notes, config)` → `SiteArtifact`; `renderPreviewPage`, `resolveSitePath`. |
| `siteExport.ts` | `createSiteZip`, `shareSiteZip` (re-checks Pro entitlement), typed errors. |
| `siteSample.ts` | Sample notes for the design preview. |

## See Also

- [Architecture](./architecture.md) — How these services fit together
- [Sync Architecture](./sync-architecture.md) — Clone vs API sync modes
- [Stores](./stores.md) — State managed by these services
