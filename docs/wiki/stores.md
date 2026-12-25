# Stores Reference

> All Zustand state stores with their state shape and key actions. See [Architecture](./architecture.md) for how stores relate to services.

## Note Store (`src/stores/noteStore.ts`)

**Purpose:** Manages the notes collection, selection, filtering, and CRUD operations.

**State:**
- `notes: Note[]` — all loaded notes
- `selectedNoteId: string | null` — currently selected note
- `filter: NoteFilter` — active filter (folder, tag, color, search)
- `sortOrder: SortOrder` — current sort (updated, created, title, pin)
- `viewMode: 'list' | 'grid'` — list vs grid display
- `isLoading: boolean`
- `error: string | null`

**Key Actions:** `loadNotes`, `createNote`, `updateNote`, `editNote`, `upsertNote`, `deleteNote`, `togglePin`

`updateNote` changes the stored note only. Outside the editor use `editNote`, which also writes the file: the next pull overwrites anything the file does not contain.

---

## Todo Store (`src/stores/todoStore.ts`)

**Purpose:** Manages todo items, completion state, and filtering.

**State:**
- `todos: Todo[]`
- `selectedTodoId: string | null`
- `filter: TodoFilter`
- `sortOrder: SortOrder`
- `isLoading: boolean`
- `error: string | null`

**Key Actions:** `loadTodos`, `createTodo`, `updateTodo`, `toggleTodo`, `deleteTodo`

Each of these also writes the todo's file and schedules or cancels its reminder, so every caller (list, kanban, AI) behaves the same.

---

## Canvas Store (`src/stores/canvasStore.ts`)

**Purpose:** Manages canvas documents and their local-first document lifecycle.

**State:**
- `canvases: Canvas[]`
- `isLoading: boolean`
- `error: string | null`

**Key Actions:** `loadCanvases`, `createCanvas`, `updateCanvas`, `deleteCanvas`, `refreshCanvases`, `clearError`

---

## Chat Store (`src/stores/chatStore.ts`)

**Purpose:** The chat **thread list** only. An open conversation lives in its own `ChatSession` (`src/services/chat/ChatSession.ts`), not here — see [Coding Agents & Chat Runtime](./agent-bridge.md).

**State:**
- `threads: ChatThreadSummary[]` — chat-repo summaries (model threads) merged with device-local summaries (agent threads), newest first
- `isLoading: boolean`
- `error: string | null`

**Key Actions:** `loadThreads()`, `deleteThread(summary)`, `renameThread({ threadId, title })`, `upsertSummary(thread)`, `clearError()`

**Error handling with cached summaries:** When the chat repo raises a `ChatStorageError` with cached data (transient network or 5xx error from `ChatStorageService`), `loadThreads` keeps the cached repo summaries, still lists device-local agent threads, and surfaces the warning via `error`. Without a configured chat repo only agent threads are listed. Deleting a thread first stops its live session, then removes it from its own storage (and kills the agent process for agent threads).

---

## Agent Bridge Store (`src/stores/agentBridgeStore.ts`)

**Purpose:** Paired `gitnotes-bridge` hosts (persisted to AsyncStorage as `agent-bridges`).

**State:** `bridges: AgentBridge[]` (`id`, `name`, `url`, `addedAt`, `lastWorkspace?`), `hydrated: boolean`

**Key Actions:** `addBridge({ name, url, token })` (re-pairing the same URL refreshes token and name), `updateBridge`, `removeBridge`, `setLastWorkspace`. Tokens are never in this store — they live in `expo-secure-store` (`src/services/agent/bridgeSecrets.ts`).

---

## Repo Store (`src/stores/repoStore.ts`)

**Purpose:** Holds the saved repositories (persisted by `StorageService`) and the actions that add, remove and configure them.

**State:**
- `repositories: GitRepository[]` — includes per-repo opt-ins such as `crdtMergeEnabled`
- `isLoading: boolean`

**Key Actions:** `loadRepos`, `addRepository`, `addSshRepository` (arbitrary-host SSH repo: validates key, stores it, clones, rolls back on failure — see [SSH Remotes](./ssh-remotes.md)), `removeRepository` (also deletes a server's SSH key with its last repo), `removeRepositoriesForHosts`, `setCrdtMergeEnabled` (per-repo CRDT merge toggle, see [Sync Architecture](./sync-architecture.md)), `refreshRepos`

---

## AI Store (`src/stores/aiStore.ts`)

**Purpose:** Configures the active AI provider, model, and chat context.

**State:**
- `provider: AIProvider | null`
- `model: string`
- `chatRepoProvider: 'github' | 'gitlab' | 'gitea' | 'forgejo'` / `chatRepoHostId: string | null` — which git host holds the chat repo (absent = `github`); `ChatStorageService.setChatRepoHost` mirrors them
- `chatRepoOwner: string | null`
- `chatRepoName: string | null`
- `isConfigured: boolean`

**Key Actions:** `setProvider`, `setModel`, `setChatContext`

---

## Pro Store (`src/stores/proStore.ts`)

**Purpose:** Manages Pro subscription state, entitlements, and paywall display.

**State:**
- `status: 'loading' | 'pro' | 'free'`
- `entitlementActive: boolean`
- `trialActive: boolean`
- `trialEndsAt: number | null`
- `entitlementExpiresAt: number | null`
- `offeringsReady: boolean`
- `monthlyPackage: PurchasesPackage | null`
- `yearlyPackage: PurchasesPackage | null`
- `lifetimePackage: PurchasesPackage | null`
- `currentOffering: PurchasesOffering | null`
- `isPurchasing: boolean`
- `isRestoring: boolean`
- `error: string | null`
- `interstitialEligible: boolean`
- `configured: boolean`

**Key Actions:**
- `initialize` — configures RevenueCat and resolves entitlement
- `refresh` — re-fetches customer info
- `purchaseMonthly`, `purchaseYearly`, `purchaseLifetime`
- `restore` — restores purchases from App Store
- `loadOfferingsIfNeeded`
- `markInterstitialShown`
- `bindAccount`, `unbindAccount`

**Simulator Pro/Free overrides:** In `__DEV__`, `EXPO_PUBLIC_FORCE_ENABLE_PRO_ON_SIMULATOR` forces the Pro gate open on iOS Simulator and Android unless set to `'false'`. On iOS Simulator, `'false'` forces the derived gate and status to Free for paywall QA; physical iOS devices and production builds use the real RevenueCat entitlement.

---

## Account Store (`src/stores/accountStore.ts`)

**Purpose:** Manages user accounts (GitHub, GitLab, etc.) and authentication tokens.

**State:**
- `accounts: Account[]`
- `activeAccountId: string | null`

**Key Actions:** `addAccount`, `removeAccount`, `setActiveAccount`

---

## Folder Store (`src/stores/folderStore.ts`)

**Purpose:** Manages folder tree and folder selection for note organization.

**State:**
- `folders: Folder[]`
- `selectedFolderPath: string | null`
- `expandedFolderIds: string[]`

**Key Actions:** `loadFolders`, `createFolder`, `deleteFolder`, `selectFolder`

---

## Reminder Store (`src/stores/reminderStore.ts`)

**Purpose:** Manages reminders for notes, folders, repositories and tags. Todo reminders live on the todo itself.

**State:**
- `items: ReminderItem[]`
- `isLoading: boolean`

**Key Actions:** `loadItems`, `createItem`, `updateItem`, `deleteItem`. The store only persists; `ReminderService` schedules and cancels the notifications, including `setEnabled`.

---

## Template Store (`src/stores/templateStore.ts`)

**Purpose:** Manages note templates.

**State:**
- `templates: Template[]`
- `isLoading: boolean`

**Key Actions:** `loadTemplates`, `createTemplate`, `deleteTemplate`, `applyTemplate`

---

## Render Style Store (`src/stores/renderStyleStore.ts`)

**Purpose:** Manages per-note render style preferences (markdown, rich text, plaintext).

**State:**
- `defaultStyle: RenderStyle`
- `perNoteOverrides: Record<string, RenderStyle>`

**Key Actions:** `setDefaultStyle`, `setNoteOverride`

---

## Site Publish Store (`src/stores/sitePublishStore.ts`)

**Purpose:** Persists the Pro "Publish as website" settings — the site design/identity config and the ids of the notes chosen for publishing. See [Site Publishing](./site-publishing.md).

**State:**
- `config: SiteConfig` — design (preset, colors, fonts, layout, toggles) plus identity (title, links, public URL, custom CSS)
- `noteIds: string[]`
- `hasHydrated: boolean`

**Key Actions:** `hydrate`, `updateConfig`, `setPreset`, `setAccent`, `setPaletteColor`, `toggleNote`, `setNoteIds`

Storage key `@gitnotes:publish_site`. Hydrate and `updateConfig` run values through `normalizeSiteConfig`; the store is hydrated in `App.tsx`.

---

## Conflict Store (`src/stores/conflictStore.ts`)

**Purpose:** Manages sync conflicts requiring user resolution.

**State:**
- `conflicts: Conflict[]`
- `selectedConflictId: string | null`
- `isResolving: boolean`

**Key Actions:** `loadConflicts`, `resolveConflict`, `dismissConflict`

---

## Git Activity Store (`src/stores/gitActivityStore.ts`)

**Purpose:** Tracks recent git operations for display in the UI.

**State:**
- `recentCommits: Commit[]`
- `recentPushes: Push[]`
- `unpushedCount: number`

**Key Actions:** `recordCommit`, `recordPush`, `clearHistory`

---

## Preview Spacing Store (`src/stores/previewSpacingStore.ts`)

**Purpose:** Device-local vertical-rhythm preference for the rendered markdown preview (Settings → Note rendering → Preview spacing). `getMarkdownStyles(colors, isDark, overrides, spacing)` maps the preset to line height and block/list-item gaps (`src/utils/previewSpacing.ts`).

**State:**
- `spacing: 'compact' | 'github' | 'relaxed'` (default `github`: 24px line height, 16px between blocks, 4px between list items, as on github.com)
- `hydrated: boolean`

**Key Actions:** `hydrate`, `setSpacing`. Consumers call `usePreviewSpacing()`, which hydrates on first use.

---

## Floating Git Button Store (`src/stores/floatingGitButtonStore.ts`)

**Purpose:** Persisted visibility preference for the app-wide floating git button (Settings → Sync). Defaults to visible.

**State:**
- `visible: boolean`
- `hydrated: boolean`

**Key Actions:** `hydrate`, `setVisible`, `toggle`

---

## Language Style Store (`src/stores/languageStyleStore.ts`)

**Purpose:** Whether the app uses everyday wording ("save a version", "notebook") instead of Git terms ("commit", "repository"). Set by the onboarding audience question, changed in Settings → Wording → Plain language. Persisted under `@gitnotes:plain_language`; absent means "never chose" and the technical wording applies.

**State:**
- `plainLanguage: boolean`
- `chosen: boolean` — true once the user picked in onboarding or Settings
- `hydrated: boolean`

**Key Actions:** `hydrate`, `setPlainLanguage`, `resetChoice` (next onboarding asks again; current wording stays until restart)

---

## Git Operation Store (`src/stores/gitOperationStore.ts`)

**Purpose:** Tracks in-flight git operations for progress display.

**State:**
- `operations: GitOperation[]`
- `isAnyRunning: boolean`

**Key Actions:** `startOperation`, `endOperation`, `cancelOperation`

---

## Draft Store (`src/stores/draftStore.ts`)

**Purpose:** Stores unsaved edits as drafts for recovery.

**State:**
- `drafts: Record<string, string>` — noteId → draft content
- `lastSavedAt: Record<string, number>`

**Key Actions:** `saveDraft`, `loadDraft`, `clearDraft`

---

## AI Hub Store (`src/stores/aiHubStore.ts`)

**Purpose:** Manages AI Hub (multi-provider AI chat) state and picker visibility. `goNewChat` opens the model/agent picker when at least one bridge is paired (`newChatPickerVisible`), otherwise starts a model chat directly (`startModelChat`).

**State:**
- `pickerVisible: boolean`
- `selectedProviders: AIProvider[]`

**Key Actions:** `openPicker`, `closePicker`, `selectProvider`

---

## GitHub Activity Store (`src/stores/githubActivityStore.ts`)

**Purpose:** Tracks GitHub notifications and activity for the Explore screen.

**State:**
- `notifications: GitHubNotification[]`
- `lastFetchedAt: number | null`

**Key Actions:** `fetchNotifications`, `markRead`

---

## Git Button Action Store (`src/stores/gitButtonActionStore.ts`)

**Purpose:** Queues actions triggered by the floating git button (push, pull, sync).

**State:**
- `queuedAction: GitButtonAction | null`
- `isHolding: boolean`
- `holdProgress: number`

**Key Actions:** `queueAction`, `setHolding`, `setProgress`

---

## See Also

- [Services](./services.md) — Business logic layer that updates stores
- [Architecture](./architecture.md) — Overall data flow
- [Screens](./screens.md) — UI components that consume stores
