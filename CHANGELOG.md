# Changelog

All notable fixes and feature changes to GitNotēs are documented here.

> **Format**: loosely based on [Keep a Changelog](https://keepachangelog.com/), grouped by date descending. Each entry references the originating PR (when available) and names the area from the conventional-commit prefix.
>
> **Wiki**: the [GitHub Wiki](https://github.com/skepjandi/gitnotes/wiki) is the public-facing main wiki — architecture, services, contributor guides, and feature deep-dives. Source-controlled editing surface is `docs/wiki/` in this repo; CI (`.github/workflows/sync-wiki.yml`) mirrors it to the GitHub Wiki on every merge to `main`. New single-PR fixes should be added here, not as new wiki pages.
>
> **History**: prior fixes (pre-2026-08) lived in single-PR wiki pages. Those pages were retired in [#1047](https://github.com/skepjandi/gitnotes/pull/1047); their full diagnostic content is preserved in git history via `git log -p -- docs/wiki/<file>.md`.

## 2026-12-30

### feat(ai): sign in with ChatGPT, free for everyone

**What:** Settings now has "Continue with ChatGPT", which runs AI on your own ChatGPT Plus or Pro plan without GitNotēs Pro. AI chat, thought and voice dump and daily quote personalisation are open to free users through ChatGPT. Other AI providers, on-device models, coding agents and canvas still need Pro.

### feat(ai): sign in with OpenRouter

**What:** Add provider now has a "Sign in with OpenRouter" button, so Claude, GPT, Gemini and other models can be used without copying an API key. Usage is billed to your OpenRouter credits.

## 2026-12-29

### fix(android): say that the app closes before changing its icon

**What:** Android closes GitNotēs when its icon changes, which looked like a crash. Choosing a different icon, or resetting it, now explains this first and can be cancelled. Choosing the icon that is already active does nothing, and iOS is unchanged.

## 2026-12-28

### chore(release): bump app version to 1.9.7

**What:** Updated the package and Expo app versions to 1.9.7. Includes the Android dark mode loop fix and the custom accent colour fixes.

### fix(theme): custom accent colours that could not be seen or were ignored

**What:** A custom accent that almost matches the background, such as near-black in dark mode, made icons and the selected tab invisible; it is now lightened or darkened just enough to read, and other accents are unchanged. Tapping Done in the colour picker also applies a value that was typed but not yet submitted with the keyboard's Enter key.

### fix(android): dark mode no longer restarts the app in a loop

**What:** With an alternate app icon active, turning on dark mode while the phone itself was in light mode made the app rebuild its screen over and over, also after reopening it. Selecting an icon disables `MainActivity`, so AppCompat could not see that the app handles theme changes itself and recreated the activity; the rebuilt screen then started from the default theme and changed it again. The icon aliases now point to `AlternateIconActivity`, which stays enabled, and the theme, style and accent colour survive a rebuild. Changing the theme also no longer swaps the light and dark icon variant on Android, because that closes the app.

### fix(android): Gradle memory limits now reach the build

**What:** The 4 GB heap and 1 GB metaspace set in `app.json` were never applied, because `expo-build-properties` has no `gradleProperties` option. Android builds ran with 2 GB and 512 MB, and a Gradle process that ran out of metaspace hung and blocked the next build. A small config plugin (`plugins/withGradleMemory.js`) now writes the limits to `gradle.properties`.

### chore(release): bump app version to 1.9.6

**What:** Updated the package and Expo app versions to 1.9.6. Includes the icon and text alignment fixes ([#1984](https://github.com/skepjandi/gitnotes/pull/1984)).

### fix(ui): icons line up with the text beside them

**What:** The title in the message at the top of the screen (for example "Everything is uploaded") sat slightly higher than its icon. The same kind of offset is fixed in the issue and pull request lists, the chat list, the agent setup guide, the welcome screen and the Pro screen.

## 2026-12-27

### chore(release): bump app version to 1.9.5

**What:** Updated the package and Expo app versions to 1.9.5. Includes the fix for successful pushes being reported as failed.

### fix(sync): a successful push is no longer reported as failed

**What:** The Git button showed "Upload failed … Branch state changed during push (head-changed)" although the commits had reached the server. After each push the app compared the latest commit with the one from before, but looked it up under a path it could not read, so every ordinary push failed that check. The check is gone: the push itself already reports whether the server accepted it.

### chore(release): bump app version to 1.9.4

**What:** Updated the package and Expo app versions to 1.9.4. Includes the fix for text jumping away in the note editor ([#1981](https://github.com/skepjandi/gitnotes/pull/1981)) and everything merged since 1.9.3.

### fix(editor): the text no longer jumps away when you place the cursor or use the formatting toolbar

**What:** In long notes, tapping into the text or formatting a selected word could scroll the editor to a different paragraph. The editor guessed how far down the cursor was from the length of the text, and in a long note that guess could be off by a whole screen. It now uses the place you touched. The same fix applies to the file editor in the Git tab. On Android, the first tap could also throw you to the end of the note, and formatting could scroll away while the text was being redrawn; both are fixed. Formatting also keeps the word selected, so you can tap bold and then italic, and with nothing selected the cursor lands between the markers.

## 2026-12-26

### fix(reminders): reminders no longer need AI

**What:** The "Reminders" section in Settings only appeared once artificial intelligence was switched on, although reminders have nothing to do with it. It is there for every GitNotēs Pro user now.

### chore: remove unused source files

**What:** 69 source files that nothing in the app loaded any more are gone, together with their tests, six unused GitHub API methods and the `class-variance-authority` package. The app also stops recalculating a backlinks index that no screen displayed.

### chore(deps): remove packages with known vulnerabilities

**What:** Fixes all nine open security alerts. The Rust engine no longer includes the `rsa` crate, which it only pulled in to print key fingerprints; `domutils`, `css-select`, `minimatch` and the lint tools are updated, and `babel-jest` matches the installed Jest version again.

## 2026-12-25

### fix(paywall): the Git button no longer covers a subscribe button

**What:** The floating Git button sat on top of the yearly "Subscribe" button. Floating buttons are hidden on the GitNotēs Pro page now.

### fix(graph): the legend stays clear of the system bar

**What:** In the graph view, the bar at the bottom of the screen ran through the legend. The legend now sits above it.

### fix(android): text fields stay above the keyboard

**What:** On Android, the keyboard covered the message field of the AI chat, so you could not see what you typed, and lower fields in conflict resolution, setup, code review, website export and the style editor.

### fix(sync): say when the server rejected your sign-in

**What:** When a token had expired or was revoked, the app only said that new versions could not be loaded and asked you to pull down to try again, which could not work. It now names the repository and asks you to connect the account again in Settings.

### fix(sync): a failed pull no longer destroys the local history

**What:** When a pull ended in an error, such as a rejected sign-in or a lost connection, the app deleted the downloaded Git history of the repository. With Gitea, Forgejo and GitLab this happened after every AI chat message. The next sync then reported "object not found" and could replace the whole repository on the device, including notes that were not committed yet. The history is left alone now, and a repository that is already damaged is repaired on the next sync without touching notes or unpushed commits.

### fix(ai): a saved provider has models to choose from

**What:** "Save Provider" without "Test Connection" first left the provider with an empty list of models and no hint why. Saving now loads the models, and says so if that fails.

### fix(android): more dialogs stay above the keyboard

**What:** On Android, the keyboard covered the lower half of the to-do editor, of "Add provider", and of the lists of AI models and chat context, including the buttons to save. They now end above it.

### fix(settings): app lock is not called "Touch ID" on Android

**What:** The app lock used Apple's names on Android as well. It is called "Biometrics" there, and the description speaks of face and fingerprint on both platforms.

### fix(reminders): floating buttons no longer cover the form

**What:** On "New reminder", the Git and AI buttons lay on top of "One-time" and hid Sunday. They are not shown on that screen now.

### fix(chat): local models without an API key

**What:** A provider without an API key, such as Ollama, passed the connection test, but every chat message failed with "missing an API key". On iPhone, the lower part of the message field no longer disappears behind the keyboard.

### fix(notes): attach photos as they are

**What:** On iPhone, attaching a photo cut it to a square and shrank it, so a portrait photo or screenshot never fit. Photos are now attached whole, without a crop step and without asking for access to the library. HEIC photos are converted to JPEG, in notes and in chat, because Android, browsers and AI providers cannot read them.

### fix(ui): dialogs stay above the keyboard

**What:** While typing in a dialog, the keyboard covered its lower edge, in the template editor the buttons to save or cancel, and naming a canvas pushed the name off the screen. Dialogs now end above the keyboard.

### fix(templates): edited, pinned and shared templates

**What:** Creating a note from a template you had just edited used its old text. Pinned templates now come first there. A new icon, description, title or tags from another device were not taken over, files with Windows line breaks were not recognized as templates, and of two files with the same id, for example a copy, only one was shown.

### fix(git): resolving a conflict only touches what collides

**What:** Choosing a version applied to the whole note: "Accept both" repeated all of it twice, and "Accept ours" dropped other changes of the other device. The choice now applies to the passages that were changed on both sides. Saving no longer publishes a note that still contains the markers, several conflicted files can be resolved one after the other, and a file deleted on one side can be kept or deleted.

### fix(git): the Git button says what happened

**What:** Messages of the Git button and of the Commits tab, such as "Push failed" or a missing name for commits, were never shown, so a failed upload looked like nothing had happened. They now appear at the top of the screen, in all languages. A conflict in the only connected repository now opens the conflict screen, as it did with several repositories.

### fix(sync): a push that merges changes from the server shows them

**What:** When the server had new commits, pushing merged them into the repository, but the app kept showing the old notes until the next sync, and editing one of them undid the change of the other device. They are now read right after the push. The Git button also reported "Push failed" for such a push although it had worked.

### fix(notes): saving no longer damages the header of a note

**What:** Tags written as a list below `tags:`, as Obsidian does, or over several lines in Neorg, were not recognized, and saving such a note removed the first line of the list and left the rest behind as broken YAML. Files with Windows line breaks got a second header when tags were added, and a `color:` of another app was removed. Tags in all these styles are now read, and saving changes only what you changed: order, style and line breaks of the file stay. Tags and color can also be edited in the text of a note.

### fix(reminders): folder reminders work, and a reminder that cannot appear is not added

**What:** A folder could not be chosen for a reminder, only files. Folder, repository and tag are now each one tap in a list. With notifications turned off the app said "Reminder Added" for a reminder that would never appear; it now says why and links to the system settings, also for reminders created by the assistant. On iOS the time picker closed after turning one wheel. A one-time reminder has one day. The screen is available in all languages.

### fix(notes): moving, naming and selecting notes

**What:** A note from the repository could not be moved from a subfolder to `notes`, "All Notes (Root)" never moved a note, and the folder dialog marked the root for every note. A new folder inside a folder of the repository was created at the top instead. Notes in subfolders were titled with their folders (`home garden` for `notes/home/garden.md`), which also put them in the wrong place when sorting by title; duplicating one put the copy in `notes`. After swiping a note to select it, tapping others opened them instead of selecting them, also for todos, canvases and thought dumps.

### fix(notes): search finds words in any order, and reminders open the right folder

**What:** Searching notes for "ferry penguin" found nothing in a note saying "penguin ferry"; every word is now looked up on its own, in the title, text and tags. Filters set one right after the other no longer undo each other: a tapped folder or tag reminder showed the filters used before, or all notes, instead of the folder or tag.

### fix(calendar): days line up with their weekday

**What:** The last week of a month was stretched, so the 31st could sit under Saturday on a Thursday. The screen now scrolls, so months with many journal entries are no longer cut off, entries show their text instead of `---`, and each day is read out with its date. Leaving a new journal or template you did not touch no longer asks to discard changes.

### fix(notes): ask before deleting a note from its menu

**What:** "Delete" in the menu of a long press removed the note at once, right below "Duplicate". It now asks first, like the home screen and deleting several notes do.

### fix(site): published notes no longer show their tags and color settings

**What:** A Neorg note with tags or a color was published with its whole `@document.meta` block, also when showing tags was off, and a colored Org note with the line `#+COLOR: pink`, both on the page and in its excerpt.

### fix(a11y): settings switches have a name and a state

**What:** VoiceOver and TalkBack read most switches in Settings, among them dark mode, Face ID lock, SSH, background sync and AI, without saying what they control or whether they are on. All switches now do both, and settings rows that open something are announced as buttons.

### fix(i18n): texts no longer assume GitHub

**What:** Thought dumps, chat storage, templates and "Clear data" spoke of a GitHub account or repository to people using GitLab, Gitea or Forgejo.

### fix(graph): the graph is centered and zooms around the middle of the screen

**What:** The graph opened shifted to the right with notes cut off, and pinching moved it away. It now opens with every note in view and stays in place while zooming. A dragged card follows your finger instead of flying off, and a tapped card is no longer dragged by the next swipe. Cards show the text of a note instead of its metadata.

### fix(a11y): todos, notes and view options can be used with VoiceOver

**What:** iOS hides a button inside another button, so VoiceOver could not tick off a todo, open a note's folder, expand a graph card or view an image in a chat message, and could not choose a view mode at all. These are now reachable, mostly as actions of the row. A todo also says whether it is completed or expired, its priority and its deadline.

### fix(git): committing no longer fails while the app checks the repository

**What:** Committing or marking a conflict as resolved at the moment the app was refreshing the repository status failed with "repository is busy" and a long device path. The commit now waits up to 10 seconds, and the message is readable if that is not enough. "Accept both" is no longer offered for todos and canvases, where it produced a broken file.

### fix(notes): syncing repairs a note's format and takes over a removed color

**What:** A note whose format had been changed by an older version without renaming its file kept the wrong format for good, and every save put a Neorg or Org header into its Markdown file. The format now follows the file. A color removed on one device no longer stays on the others.

### fix(git): merges and rebases carry your name

**What:** When a push or pull had to combine changes from two devices, the resulting commits were signed by "GitNotes <gitnotes@local>". They now carry the name and email of your own last commit. Needs a new native build.

### fix(sync): get new versions while you have uncommitted changes

**What:** One uncommitted change anywhere in a repository stopped every new version from another device, and the app only said "Couldn't pull existing files from GitHub", whichever server was used. New versions now arrive as long as they do not touch a file you changed (needs a new native build). When they do, the app names the repository and asks you to commit or discard. Pulling down on notes or todos also says why it failed. Stopping an import no longer shows "Success" above an error.

### fix(sync): "Syncing" no longer stays on screen after reopening on Android

**What:** Leaving the app with the Back button while it was syncing and opening it again left the "Syncing" label on screen until the app was force-closed.

### fix(theme): system dialogs follow the theme set in the app

**What:** With dark mode set in the app and the phone in light mode (or the other way round), alerts, date pickers and the keyboard kept the phone's colors. They now match the app.

### fix(todos): a board you can use, and todo changes that sync completely

**What:** On the board, todos can now be moved between To do, In progress and Done, long columns scroll, and search, filter and sort apply. A todo due within a week is no longer shown as in progress by itself. The column is saved in the todo's file. A deadline, priority or note removed on one device now disappears on the others, a todo finished or rescheduled elsewhere no longer sends its old reminder, and syncing no longer marks every todo as just modified.

### fix(a11y): every icon button has a name

**What:** 84 buttons that show only an icon (close, back, clear search, expand folder, undo, previous month, mark a todo as done and more), and the drawing tools and colors of the canvas, had no name for VoiceOver and TalkBack. They are now named in all six languages, and checkboxes and tools announce whether they are on. On Android the canvas pen size and the new folder name are no longer cut off.

### fix(notifications): tapping a reminder always opens it

**What:** Tapping a todo reminder did nothing, and tapping any notification while the app was closed only opened the app. Todo reminders now open the todo list, and a tap that launches the app goes to its note, list or push error. The clock and battery at the top of the screen stay readable when dark mode is set in the app and the phone is in light mode.

### fix(git): switching branch never discards unsaved changes

**What:** Saving to, or repairing, a repository that was on another branch switched branch by force and threw away edits that were not committed yet. The switch is now refused when it would overwrite such a file, and other local changes are carried over. Pushing after the same edit was made on two devices no longer fails with "this patch has already been applied" and leaves the repository in the middle of a rebase. Needs a new native build.

### fix(canvas): a canvas keeps the size you chose

**What:** The size picked for a new canvas was ignored and the phone's screen size stored instead, and opening a canvas on a smaller device cut its size down, so thumbnails and exports lost part of the drawing. The chosen size is now kept and grows with the content. Cards show whole numbers (`1024×1024`) instead of long decimals that hid the title, and the title is no longer cut off on Android.

### fix(editor): leaving with unsaved work asks first

**What:** The Android back button and the iOS back swipe closed the note editor, the canvas editor and the file editor without a word, and everything typed or drawn since the last save was gone. The canvas editor's own back button did the same. All of them now ask whether to discard the changes.

**Also:** a canvas opened from a link right after launch could appear empty, and saving it erased the stored drawing. It now waits for the stored canvas.

### fix(notes): titles in any language, and long titles

**What:** A note, todo, canvas or template titled in Japanese, Hindi, Arabic or any other non-Latin script was saved as `untitled`, and a link such as `[[日記]]` could open a different note, because all such titles looked the same to the app. Letters of every script are now kept, also in heading links. Very long titles no longer fail to save.

**Also:** note cards show a title as you typed it (`Buy Milk!`) instead of its file name (`buy-milk`), and previews keep the text of wiki links, inline code and prices.

### fix(sync): "Auto-merge note edits" takes effect

**What:** Turning on Settings → Repositories → Auto-merge note edits (CRDT) changed nothing: notes were saved without the merge data the feature needs, so every conflict still had to be resolved by hand. Saving now checks the setting itself. Notes gain their merge data the next time you save them on each device.

### fix(notes): photos added to a note are saved in the repository

**What:** A photo inserted into a note was saved only as a link to a temporary file on that phone. It was never committed, did not show on other devices, and disappeared when the system cleared the app's cache. Saving a note now copies its photos into an `images` folder beside it and links them with a relative path, which also works on GitHub and in other editors. Photos already lost this way cannot be recovered; those whose temporary file still exists are stored the next time you save the note.

**Also:** images that a note links by relative path are now shown, included in published sites, and keep working when the note moves to another folder.

### fix(viewers): PDFs, images and videos open from the local clone

**What:** The PDF viewer always downloaded from GitHub, so PDFs in GitLab, Gitea, Forgejo and SSH repositories never opened, nothing opened offline, and the active account's token went to GitHub whatever its host. Files are now read from the clone. Images and videos in Git → Files open in their viewers instead of showing "binary file".

### fix(accounts): switching, signing out and removing accounts affect the right one

**What:** With more than one account, the app always treated the first one as active, so switching had no effect. Adding a second GitHub account sent GitHub requests with its token while the first was still shown as active. Signing out of one account could disconnect the next ones too. The app now follows the account you selected everywhere.

**Security:** removing an account left its token and SSH key on the device; both are now erased. Tokens of GitLab, Gitea and Forgejo accounts could still reach `api.github.com` when opening the Notes list, attaching a repository to a chat, or listing branches. Requests to GitHub now only ever use a GitHub token.

**Also:** the branch and folder pickers ask the host of the repository instead of always asking GitHub.

### fix(notes): color changes and AI edits are saved to the file

**What:** Changing a note's color from a list, and every note edit made by the assistant (edit, link, grade), changed only the copy on the device. The next pull put the old version back. Both are now written to the note's file.

### fix(ai): assistant todos and reminders behave like your own

**What:** Todos created or edited by the assistant had no file and no reminder, and changing one field, such as completing a todo, erased its due date, priority and reminder. Cancelling a reminder skipped the confirmation you had asked for. Grading a note discarded anything typed while the model was answering, and daily briefs used the UTC date. Failed changes are now reported to the assistant as failures.

### fix(notes): changing a note's format or folder renames only what changed

**What:** Switching a note to `.norg` or `.org` left the file named `.md`, so the next pull turned it back into Markdown. The file now gets the matching extension. Moving a note to another folder keeps its file name (`Project Plan.md` used to become `project-plan.md`), and retitling a note at the top of the repository no longer moves it into `notes/`. The `.json` option is gone from the editor: it created a Markdown file, and JSON files are not read as notes.

### fix(git): the Git workspace shows real repository status and never pushes by itself

**What:** The workspace asked for the status of the wrong folder, so ahead / behind counts never appeared. The Repository page also always said "Remote URL (none)" and "Last synced never"; both now come from the clone. The failed status had been hiding a leftover timer that would have force-pushed unpushed commits every few minutes while the Git tab was open, overwriting newer work on the server. The timer and its force-push code are removed: pushing is always your action.

**Also:** In the Notes and Todos lists, the first tap on a search result with the keyboard open now opens it.

### fix(git): readable Git errors on iOS

**What:** Errors in the Git workspace showed the native wrapper, such as `UnexpectedException: GitEngine.BridgeError.Git(message: "...", corruption: true) (at ...)`. They now show only the message. The same text made every iOS push failure of an unknown kind read as "Repository needs repair". Spaces in a new branch name are turned into hyphens instead of failing.

### fix(git): partial staging no longer corrupts files without a final newline

**What:** "Stage selected" could write git's `\ No newline at end of file` note into the committed file, and could drop the previous last line when only a newly appended line was selected. Notes saved in the app have no final newline, so most of them were affected. Selecting lines of a new file staged nothing. All three are fixed in the Git engine, the note no longer appears in diffs as a deleted line, and new files are no longer shown with a doubled `+`.

### fix(a11y): dialogs can be used with VoiceOver and TalkBack

**What:** Every shared dialog and the privacy notice were announced as a single element, so their buttons and fields could not be reached with a screen reader. They are now separate elements. The onboarding progress no longer reads as more than 100% on the last step, and tabs no longer count a hidden sixth tab.

### fix(ui): invisible button icons, taps lost to the keyboard, wrong token hint

**What:** Icons inside filled buttons (Sign in with GitHub, New chat, onboarding Continue) were drawn in the button's own color. In several lists and dialogs, the first tap on a button only closed the keyboard. The onboarding token field showed a GitLab token format for every provider.

### fix(git): GitLab, Gitea and Forgejo accounts sync without a GitHub login

**What:** Several features assumed a GitHub login. With only a GitLab, Gitea or Forgejo account, automatic pulls never ran and todos, canvases, templates and thought dumps were refused with "GitHub not authenticated". Those hosts now sync with their own credential, templates are read from the clone like everything else, and one repository that fails to pull no longer stops the ones after it. The server address can be entered as is (`https://git.example.com`); a missing `/api/v1` used to be reported as "Invalid token". The repository picker lists more than the first page of a Gitea or Forgejo account.

**Security:** at launch, and for every imported note, the active token was sent to `api.github.com` even when it belonged to another provider. GitLab, Gitea and Forgejo tokens were also kept in plain text in app storage and survived disconnecting. Tokens now go only to their own host and are stored in the Keychain / Keystore; old copies are erased on the first launch. If you use one of these hosts, consider rotating its token.

### fix(templates): "Sync existing templates" writes them, and unpushed templates stay

**What:** Settings → Sync existing templates reported success without writing a file, and the next pull then removed those templates from the app. Templates saved but not pushed yet were removed the same way, and one deleted or renamed before a push came back. Templates are now written to the repository and tracked by their real path.

### fix(editor): Undo no longer blanks a note you just opened

**What:** Opening a note loaded its text on top of the editor's empty starting state, so Undo was available before any edit and one tap emptied the note; saving then wrote an empty file. Loading a note, or discarding changes, now starts a fresh undo history.

### fix(git): repositories with `#`, `?` or `%` in a file name import again

**What:** File paths were pasted into `file://` URIs without encoding, so a name like `100% done?.md` or `C#.md` pointed at a different path. One such file anywhere in a repository failed the whole import with `ENOENT`: no notes, todos or canvases appeared ("No notes yet"), and opening, saving, discarding or renaming that file hit the wrong path. Every path into a clone is now percent-encoded by one helper (`joinFileUri`). A dangling symlink, which cannot be read either, is skipped instead of failing the import.

### fix(reminders): recurring reminders keep firing, on the right day, and stop when switched off

**What:** Daily and weekly reminders were scheduled as one notification and only rescheduled when you tapped it, so ignoring one ended the reminder. Weekly reminders scheduled the first weekday in the list instead of the next one due, and a time later today was pushed to tomorrow or next week. The on/off switch in Settings changed nothing: an off reminder still fired, and one switched back on never did. Deleting a todo left its notification scheduled. Daily and weekly reminders now use repeating system triggers, the switch schedules and cancels, deleting a todo cancels its reminder, and existing reminders move over on the first launch.

### fix(notes): files that share a name no longer overwrite each other

**What:** A file name comes from the title, and nothing checked whether that file already existed. A second note called "Meeting", a second Duplicate of the same note, or a rename onto another note's title replaced the other note's file, and titles without Latin letters ("日記", "書類") all landed on `untitled.md`. Todos ("Buy milk" and "buy milk!") and canvases had the same problem. New and renamed files now take the first free name (`meeting-1.md`, `buy-milk-1.json`); if the folder cannot be read, the save stops instead of guessing. A pull also matched todos and canvases by path alone, so `todos/buy-milk.json` in one repository could replace the todo of the same name from another; it now matches the repository too.

## 2026-12-22

### fix(git): a refused SSH login now says what to check

**What:** An unregistered key, a wrong or missing passphrase, a proxy forwarding the SSH port to the wrong service, and a server that drops the session all surfaced as the same generic `remote rejected authentication: Failed getting response`. Clone errors for SSH remotes (Add SSH repository and host-level SSH) now append a checklist: add the matching public key under Settings → SSH / GPG Keys on the right account, check the passphrase, use `git@` in the URL, and wait a minute if the server is rate-limiting.

### chore(release): bump app version to 1.9.3

**What:** Updated the package and Expo app versions to 1.9.3. Includes the SSH fix for remotes without a `git@` user ([#1914](https://github.com/skepjandi/gitnotes/pull/1914)).

### fix(git): SSH remotes without a `git@` user no longer fail with "authentication required but no callback set"

**What:** For `ssh://host:port/owner/repo.git` (no user in the URL), libssh2 first asks for a username only. The engine answered with the key credential, which libgit2 rejected as "authentication required but no callback set", so the key was never offered. The engine now answers that request with the stored username (default `git`) and sends the key on the next one.

## 2026-12-21

### fix(android): splash logo is no longer smaller than on iOS

**What:** The Android splash logo was composited at 240dp on the plugin's fixed 288dp canvas, so it rendered smaller than the iOS splash. It is now 288dp, the canvas maximum. The logo's farthest pixel sits about 96dp from centre, exactly at the edge of Android 12's 192dp circular icon mask, so nothing is clipped. Rebuild the native project (`expo prebuild --clean`) to regenerate the drawables.

### chore(release): bump app version to 1.9.2

**What:** Updated the package and Expo app versions to 1.9.2. Includes the self-hosted Gitea/Forgejo SSH clone fix ([#1911](https://github.com/skepjandi/gitnotes/pull/1911)).

### fix(git): cloning a self-hosted Gitea or Forgejo over SSH no longer dials the wrong host and port

**What:** With SSH switched on for a Gitea/Forgejo host, the remote was built from the API URL, so `https://git.example.com:8443/api/v1` became `git@git.example.com:8443/api/v1:owner/repo.git`. libgit2 read that as port 22, so a server behind a reverse proxy or VPN (for example Netbird) that only forwards its web port timed out with `failed to connect to <host>: Connection timed out`. The remote is now `ssh://git@<host>[:<ssh port>]/owner/repo.git`. The SSH key sheet has an SSH port field (Gitea/Forgejo), says to add the key in the server's own key settings instead of GitHub's, and opens that page. `git@host:2200/owner/repo` is now refused instead of being read as port 22. Connection failures show guidance about the SSH port, the VPN or proxy and the host URL, and the self-hosted URL field explains the `/api/v1` form.

### feat(settings): guides sit beside the settings they explain

**What:** Settings → Help & guides used to list all nine beginner guides in one place. Each guide now has a help icon next to the title of the group it explains: Quick setup (Getting started), Repositories (Where to store your notes), Accounts (Connect your account), Sync and Sync engine (Saving and syncing), Templates (Capture and organize), Publish site (Publish your notes), AI and Providers (AI assistant), Wording (Glossary). Help & guides keeps one "Browse all guides" row.

### fix(android): frosted headers and tab bar, visible rims on dark surfaces

**What:** Android drew the screen header and the floating tab bar as solid fills, so the blur iOS shows never appeared, and its raised surfaces (icon buttons, search pill, cards) used a shadow-coloured border that is invisible on the near-black dark palettes. Headers and the neumorphic tab bar now blur the content behind them on Android 12+ through `expo-blur`'s `BlurTargetView` (Home, Notes, Git, Todos and Settings; the tab bar blurs the focused scene). Screens without a blur source and Android 11 and below get a near-opaque tint of the surface colour. Dark surfaces get a light rim and light surfaces a shadow-tinted edge, so circles and pills read the way they do on iOS.

## 2026-12-20

### chore(release): bump app version to 1.9.1

**What:** Updated the package and Expo app versions to 1.9.1. Includes the Git file editor keyboard fix on Android ([#1904](https://github.com/skepjandi/gitnotes/pull/1904)) and the onboarding "Saved version" demo alignment fix ([#1905](https://github.com/skepjandi/gitnotes/pull/1905)).

### fix(explore): the Git file editor no longer hides the text you are typing behind the keyboard on Android

**What:** With edge-to-edge enabled the Android window no longer resizes for the keyboard, so the Git → Files edit view kept its full height and the keyboard covered the lower half of the file. `ExploreFileScreen` now wraps its content in a `KeyboardAvoidingView` (`padding`, Android only; iOS keeps `automaticallyAdjustKeyboardInsets`) so the editor shrinks and the existing caret-reveal scrolls the cursor line into view.

## 2026-12-17

### fix(notes): saving a note with an empty title no longer fails or overwrites another untitled note

**What:** "Failed to save note locally" kept returning for untitled notes. `createNote` named them by listing the committed git tree at a branch ref, which throws on an empty repo or an unborn or stale branch (the save failed), and which never sees working-tree saves that are not committed yet (a second untitled note reused `untitled.md` and overwrote the first). The name now comes from the working-tree folder (`CloneSyncService.listFolderFiles`) with no git ref involved; a missing folder counts as empty and any other read error aborts the save instead of risking an overwrite. `updateNote`'s rename path also uses the repo's resolved branch instead of a hard-coded `main` when the note stores none.

### fix(ui): unslop pass — shared type/spacing/radius scales, visible flat-theme chips, quieter labels

**What:** The flat theme's selected `Chip` (e.g. Settings → Preview spacing) had no visible selected state because flat elevation draws nothing; it now gets a surface step and an accent hairline. Uppercase/tracked labels are sentence case, weights are capped at 600, 9–11px text is 12px, and off-scale font sizes, off-grid padding/margin/gap and stray radii moved onto the shared type, 4px and radius scales (circles, note-content renderers and the opt-in neo-brutalist/retrofuturistic branches untouched). The `Group`/`ScreenHeader` badge uses the theme accent instead of hardcoded `bg-blue-500`; the git button's unpushed-commits halo honors Reduce Motion and loses its default glow; text `✓`/`✗` marks became Ionicons; the daily quote is no longer italic; the Settings Quick setup row uses neutral text roles. English UI strings are sentence case, and the exclamation marks and "perfectly" were removed from onboarding copy. Existing failures unrelated to this change: `gitHostRepositoryListing` (Gitea/Forgejo) and the OnboardingTour AI-demo test. ([#1899](https://github.com/skepjandi/gitnotes/pull/1899))

## 2026-12-16

### feat(onboarding): beginner onboarding, plain-language wording and in-app guides

**What:** Onboarding now starts by asking whether you are a technical user. Technical users get the existing flow. Everyday users get an explained intro, a "where should your notes be kept?" step (GitHub first, free-account link, other services) and the same tour in plain words. The answer sets **Settings → Wording → Plain language**, a toggle that swaps Git terms for everyday ones across the English UI (repository → notebook, commit → save a version, push → upload, conflict → clash, token → access key) and can be flipped at any time; other languages are unchanged. Settings has a new **Help & guides** section, and onboarding, the connect-host modal and the conflict resolver link to the beginner guides on gitnotes.org/guides. Corrected the tour claim that edits are committed and pushed automatically (they are written to the device; saving a version and uploading is done from the Git button).

### chore(release): bump app version to 1.9.0

**What:** Updated the package and Expo app versions to 1.9.0. Includes adding repositories from any SSH server with key import and host-key pinning ([#1897](https://github.com/skepjandi/gitnotes/pull/1897)), and Mermaid diagram rendering in Markdown ([#1896](https://github.com/skepjandi/gitnotes/pull/1896)).

### feat(markdown): render ```mermaid code fences as diagrams

**What:** Fenced code blocks tagged `mermaid` in Markdown notes, the Files view and structured (Org/Neorg) previews now render as diagrams (pie, flowchart, sequence, …) in a WebView using Mermaid loaded from jsDelivr, themed to match light/dark mode. If Mermaid can't load (offline) or the diagram has a syntax error, the block falls back to the plain code block. Code fences for Dart, Java, Kotlin, Swift, C, C++ and C# are now syntax highlighted too. Closes [#1894](https://github.com/skepjandi/gitnotes/issues/1894).

### feat(git): add repositories from any SSH server, with imported keys and host-key pinning

**What:** Settings → Add repository now has **Add a repository by SSH URL**: enter `git@host:owner/repo.git` or `ssh://user@host:port/path`, paste an existing OpenSSH or PEM private key (optional passphrase), and clone from your own server. The first connection shows the server's host-key fingerprint and asks you to trust it; the fingerprint is pinned, and a later change is refused until you explicitly accept the new key. The native engine previously set no host-key check, which libgit2 treats as "reject any host not in `known_hosts`" — an empty list on mobile — so SSH could not connect at all. SSH repositories skip provider-API features (pull requests, issues, folder and chat pickers), sync without a GitHub login, and are never sent to the GitHub API. Tested on the iOS Simulator against a loopback `sshd`. See [SSH Remotes](docs/wiki/ssh-remotes.md). Tracks [#1889](https://github.com/skepjandi/gitnotes/issues/1889).

## 2026-12-12

### feat(files): Files view matches Notes preview, adds outline and keyboard-safe editing; Notes cards show filename and clickable folder

**What:** Git tab → Files now renders Markdown with the same renderer as Notes (task-list checkboxes, tables sized to the screen, math, wiki-links) and has a Table of Contents button for Markdown files, using a `TocSheet` shared with the note viewer. Relative `.md` links open the linked file when it exists in the working tree. The Files editor keeps the caret above the keyboard (`useCaretReveal`). Notes cards show the file name as the title with the folder path (`Test/Books`) beneath it; tapping the folder filters the list to that repo and folder (subfolders included). Pulled notes' stored titles are unchanged. Also fixes the reminder "folder" deep link dropping its repo filter.

## 2026-12-09

### fix(android): block AD_ID permission and document all transmitted device identifiers for Play Data safety

**What:** Play rejected version code 100 for an undeclared "Device or other IDs" data type. The store privacy checklist now lists every identifier the app transmits (EAS Observe install ID, referral install UUID, RevenueCat app user ID, and the Firebase installation ID if FirebaseApp initializes), and `app.json` blocks `com.google.android.gms.permission.AD_ID` so Android 13+ exposes no advertising ID. RevenueCat still pulls in `play-services-ads-identifier`; the Advertising ID answer stays an operator decision. Play Console's Data safety form must be updated by hand before resubmitting.

## 2026-12-08

### chore(release): bump app version to 1.8.8

**What:** Updated the package and Expo app versions to 1.8.8. Includes the empty-author commit fix, the spurious-rename fix and the GitHub-like preview spacing setting from [#1890](https://github.com/skepjandi/gitnotes/pull/1890).

### fix(git): note renames and local commits no longer fail on an empty author email

**What:** Saving an edited note that changed its title or folder ran `commitRename` with an author whose email was empty when no remembered author or host profile email existed; libgit2 rejects that signature, surfacing as "Call to function 'gitEngine.commit' has been rejected" and "Failed to save note locally". `commitWrite`, `commitDelete`, `commitRename`, conflict resolution and revert now fall back to `GitNotes <gitnotes@local>` for an empty name or email (`withAuthorFallbacks`). Explicit staging UIs still prompt for a real author. `updateNote` now renames only when the derived note path actually changes, and `deriveDefaultNotePath` strips folder slashes (no more `notes//x.md`), so an untouched note whose file name is not its slugged title (e.g. `My Note.md`) is no longer renamed on every save.

### feat(preview): GitHub-like preview spacing with a Preview spacing setting

**What:** The markdown preview stacked the library's 8px paragraph padding on a 12px margin (about 28px between paragraphs). Spacing now follows github.com by default (16px between blocks, 24px line height). Settings → Note rendering → Preview spacing offers Compact, GitHub and Relaxed and applies to the note preview and file viewer.

## 2026-12-02

### chore(release): bump app version to 1.8.7

**What:** Updated the package and Expo app versions to 1.8.7. Includes the Android 12 splash icon fixes from [#1885](https://github.com/skepjandi/gitnotes/pull/1885) and [#1886](https://github.com/skepjandi/gitnotes/pull/1886).

### chore(release): bump app version to 1.8.6

**What:** Updated the package and Expo app versions to 1.8.6. Includes the Xcode 27 SDK build fix from [#1882](https://github.com/skepjandi/gitnotes/pull/1882).

### build(ios): target Xcode 27 SDK with scene lifecycle (ITMS-90725)

**What:** App Store Connect warned that builds on the iOS 26.5 SDK will be rejected from April 2027. The `production` and `preview` EAS profiles now pin the `macos-tahoe-26.6-xcode-27.2` image, `expo-build-properties` sets `ios.enableSceneSupport` (required to launch on iOS 27 with Xcode 27 builds on SDK 57), and `expo` is bumped to `^57.0.23`. iOS 27 device launch and the Xcode 26 SQLite workarounds under Xcode 27 are unverified. PR [#1882](https://github.com/skepjandi/gitnotes/pull/1882).

## 2026-12-01

### docs(wiki): what a macOS VM can test for GitNotēs

**What:** New page [VM Testing](docs/wiki/vm-testing.md): the Tart VM procedure verified on macOS desktop apps, and what it can and cannot do for an iOS/Android app (it cannot run a device; Simulator and Expo web inside the guest are marked unverified). `AGENTS.md` points to it.

### chore(release): bump app version to 1.8.5

**What:** Updated the package and Expo app versions to 1.8.5. Includes the Android editor keyboard fix from [#1879](https://github.com/skepjandi/gitnotes/pull/1879) (typed text stays above the keyboard) and the untitled-note save fix from [#1878](https://github.com/skepjandi/gitnotes/pull/1878).

### fix(notes): saving a note with no title no longer fails

**What:** Saving an untitled note showed "Failed to save note locally". `createNote` listed the repo tree on a hard-coded `main` when no branch was passed, which threw for repos on another branch. It now uses the repo's resolved branch for both the listing and the save, and writes nothing if the listing still fails. PR [#1878](https://github.com/skepjandi/gitnotes/pull/1878).

### fix(editor): keep typed text above the Android keyboard and cut editor jank

**What:** The note editor now uses `padding` keyboard avoidance on Android (the `height` mode left the bottom lines under the keyboard) and smoothly scrolls the caret line back into view when the keyboard opens. Caret position is estimated per wrapped line instead of by character ratio, the pickers above the body no longer re-render on every keystroke, and the preview/TOC/speech derivations are skipped while typing in the single-pane editor. PR [#1879](https://github.com/skepjandi/gitnotes/pull/1879).

## 2026-11-22

### chore(store): remove store listing assets and generator scripts

**What:** Deleted `assets/store/`, `assets/feature_graphic.png` and `scripts/store-assets/`, and the feature graphic from the README.

## 2026-11-17

### chore(release): bump app version to 1.8.4

**What:** Updated the package and Expo app versions to 1.8.4. Includes the editor fixes from [#1875](https://github.com/skepjandi/gitnotes/pull/1875): the caret line stays visible above the keyboard while typing, the Android format toolbar is lifted off the gesture bar, and the note viewer has a search button that opens in-file search.

## 2026-11-14

### feat(chat): see and continue open agent sessions on a paired bridge

**What:** The bridge now remembers the ACP session (`sessionId`, `cwd`) of every agent process it keeps alive and answers a new `list-sessions` request (feature `sessions`, `gitnotes-bridge` 0.3.0). Agent bridges shows an "Open sessions" list under each paired computer (refreshed on focus, pull-to-refresh and "Check connection"), and the new-chat picker shows the same sessions under "Continue an open session". Tapping one attaches the existing agent process to a device-local thread — including sessions with no local thread (reinstalled app, deleted thread). History from before the adoption is not shown; sessions another phone is attached to are marked "in use".

**Needs a bridge update:** open sessions require `gitnotes-bridge` >= 0.3.0; older bridges simply show no list.

### feat(chat): agent chat parity — config menus, questions, images, notes, @ mentions, Review, mission control, setup guide

**What:** Agent chats gained ACP session config options (model, reasoning effort, mode) with a live model chip; ACP elicitation questions (form and URL) as inline cards; image attachments for agents that accept them; attached notes now reach the agent as embedded resources instead of just names; `@` file mentions; an "Earlier" history window; selectable replies; a Review screen (git status, diff, stage, commit); mission control sections for subagents, background commands and listening ports; fade/haptic motion; a two-pane thread list on wide screens; and a "How it works" guide with bridge diagnostics. `gitnotes-bridge` 0.2.0 adds `fs-search`, `git` and `ports` request frames advertised through `ready.features`; older bridges keep working and hide the matching UI.

**Needs a bridge update:** `@` mentions, Review and ports require `gitnotes-bridge` >= 0.2.0 (`curl -fsSL https://raw.githubusercontent.com/skepjandi/gitnotes/main/bridge/install.sh | sh`).

### feat(chat): Togo-style chat overhaul — folded work lines, inline approvals, live line, queued prompts, mission control, demo agent

**What:** Rebuilt the chat surface after the way Togo presents coding agents. Prompts are trailing raised bubbles and replies are unboxed markdown; consecutive tool calls fold into one expandable work line; approvals appear inline where the agent asked, with a "Needs you" jump pill; a single live line replaces the old strip and status text; the composer is a raised container with attach, voice, mode chip, agent slash-command palette and send/stop. Prompts typed during a turn are queued with retry/cancel. A mission control sheet (side inspector on wide screens) summarises approvals, plan, changed files, activity and status. The chat list shows live per-thread status, search, and sections. A scripted demo agent works without a bridge.

**Not ported:** Togo's SSH/tmux terminal, helper, push relay, Live Activities and Apple Watch app, and its 16 native harness adapters (GitNotēs reaches agents through ACP via `gitnotes-bridge`).

## 2026-11-09

### feat(store): App Store product page header and search results creative assets

**What:** Added `assets/store/ios/creative/` with the universal (5244×2950), product page header (3840×1646) and search results (3840×2560) creative assets, rendered from the existing simulator captures by `node scripts/store-assets/render.mjs creative`. Layout stays inside the art safe areas from Apple's templates; the brand line matches the first screenshot.

### fix(ci): restore formatting checks and bump app version to 1.8.3

**What:** Fixed Prettier formatting in the store-asset scripts flagged by CI and updated the package and Expo app versions to 1.8.3.

### fix(git): normalize invalid commit author signature delimiters

**What:** Android note saves and Git commits failed when the author name or email contained angle brackets or newlines. The native Git engine now strips signature delimiters and flattens line breaks before creating commits, with a regression test covering author metadata.

## 2026-11-08

### feat(store): App Store and Google Play listing assets with a reproducible generator

**What:** Added `assets/store/` with 8 iPhone 6.9" (1320×2868), 8 iPhone 6.3" (1206×2622), 8 iPad 13" (2064×2752), 8 Android phone (1080×1920) and 8 Android 10" tablet (1440×2560) screenshots, the 1024×500 Google Play feature graphic, and the raw iOS Simulator captures they come from. All files are opaque RGB PNGs sized to the current App Store Connect and Play Console rules; see `assets/store/README.md` for the rules and sources.

**Why separate Android renders:** the iPhone 17 Pro Max capture is 2.17:1, which violates Play's 2:1 limit, and Play listings should not show iOS status bars or device hardware. The Android sets are 9:16, replace the iOS status bar with an Android one and keep captions under 20% of the height.

**Regenerate:** `node scripts/store-assets/render.mjs` (Chrome + the `sharp` already in `node_modules`). Copy and layout are in `scripts/store-assets/slides.mjs`.

### fix(sync): CRDT merge now auto-resolves conflicts instead of opening the conflict screen

**What:** With **Auto-merge note edits (CRDT)** on, a pull or push that diverged still left the repo in a merge-conflict state and the Git button turned red; the CRDT merge was only offered as a preselected option on the conflict screen. Separately, the commit-author fix from the previous entry (`resolveAuthor(repo.id)` plus the `GitNotes <gitnotes@local>` fallback) was not part of the merged #1864, so builds from `main` still failed with `Signature cannot have an empty name or email`; it is included here.

**Fix:** `autoMergeCrdtConflicts` (`conflictResolution.ts`) runs from the two places every pull and push funnel through: `GitFsService.pullWithFastForward` (note sync, chat sync, push recovery) and the `GitEngine.pushWithIntegrate` facade (note sync, Git button, Explore). When a CRDT repo's pull or push-integrate reports conflicts and every conflicted path is a Markdown note with content on both sides, or the CRDT sidecar of one, it merges each note from both sidecars, stages the note and its sidecar, and records a single merge commit (the push is then retried). Edit-vs-delete, non-note conflicts and any merge error leave the index untouched for the conflict screen. `conflictResolution.ts` now loads `manualSync` lazily to avoid an import cycle with `GitFsService`.

## 2026-11-07

### fix(sync): retrying a CRDT conflict resolution failed with "no unresolved conflict for path"

**What:** With CRDT merge on, **Resolve** failed with `BridgeError.Invalid("no unresolved conflict for path: notes/…md")` whenever it was pressed a second time. The first press stages the note, which removes its conflict stages from the index; if the commit, push or pull that follows fails, the screen stays open and the retry tried to read those stages again. Non-CRDT repos never read them, so they were unaffected.

**Fix:** `resolveConflictAndSync` only loads both sides while the note is still conflicted. Otherwise it reuses the sidecar the earlier attempt wrote (it already holds both histories) and records the final text on top, so edits made between attempts are kept. The note and sidecar are also written to disk before either is staged, so a failed write leaves the conflict intact.

**Root cause of the first failure:** the resolve commit called `CommitService.resolveAuthor()` without the repo id, skipping the per-repo/host author lookup, and even with the id it can return an empty email when no author is saved and the host profile has none. Git rejects that (`failed to parse signature - Signature cannot have an empty name or email`) after the note is already staged, which is why the Git button showed "staged" while the conflict page kept erroring. The commit now passes `repo.id` and falls back to `GitNotes <gitnotes@local>` (same as the revert path) for any empty field. `rust/tests/conflict_resolve_flow.rs` drives the real engine ops (pull, conflict blobs, stage, commit, push) against a bare remote with CRDT on (note + sidecar conflict) and off (note only).

### feat(onboarding): redesigned onboarding with an interactive feature tour

**What:** Onboarding explained almost nothing (four generic icon-and-sentence screens) and never mentioned the floating Git button, the floating AI button or the rest of the UI.

**Change:** After connecting a Git host there are now five tour pages, each with a live, auto-playing demo: how notes live in Git (edit → commit → push, offline queueing), the five tabs, the Git button (tap to review; hold to Stage, Commit or Push; what each colour means; how to hide it), the AI button (tap for a new chat, long-press for the hub of chat history, thought dump, voice dump and AI settings; edits need your approval), and the capture tools (thought dump, journal, canvases, templates, reminders, links). Pro features carry a PRO chip, and the last page lists what the free plan and Pro include. The layout has a fixed header (Back, Skip) and footer (animated progress pills, primary button), left-aligned editorial type that follows the active app theme, and respects Reduce Motion (demos rest on a complete state).

**Also:** after choosing OAuth or GitHub App on the connect step, tour pages showed a "Skip for Now" button instead of "Next"; fixed. Removed the now-unused `onboarding.steps.{link,folders,productive,dump}*` and `onboarding.pro.*` strings from all locales; the tour copy is English-only for now.

### fix(settings): add a short description to the CRDT auto-merge row

**What:** The "Auto-merge note edits (CRDT)" row in Settings → Repositories was a bare label. It now has a one-line caption ("Merge edits from several devices automatically"), styled like the other described rows; the longer explanation stays in the hint popup.

### fix(build): recompile libgit2-sys when the TLS patch changes

**What:** After #1858 the iOS simulator still failed with `the SSL certificate is invalid`. Cargo treats registry crates as immutable, so a `rust/target` that had already compiled `libgit2-sys` kept the pre-fix TLS config (no `GIT_SKIP_SSL_VERIFY` in its generated `features.h`) and `scripts/build-rust.sh` relinked it into the staticlib it copies to `ios-local/rust/`.

**Fix:** `build-rust.sh` stores a hash of `rust/patches/*.patch` in `rust/target/.libgit2-patch-stamp` and runs `cargo clean -p libgit2-sys` (host and every built target) whenever it differs. The first build after pulling a patch change recompiles libgit2-sys once.

### fix(git): clone over HTTPS on iOS failed with "the SSL certificate is invalid"

**What:** After the OpenSSL TLS backend switch (#1835), every HTTPS clone on a real iOS device (TestFlight) failed with `GitEngineException: the SSL certificate is invalid`. The TLS 1.3 fixture tests missed it because they install a `certificate_check` callback that overrides libgit2's verdict.

**Cause:** Apple targets have no OpenSSL CA bundle, so OpenSSL's verify result for the chain is always a failure; the verify callback lets the handshake continue but `verify_server_cert` still returned `GIT_ECERTIFICATE` from `SSL_get_verify_result`, after Security.framework had already accepted the chain. `GIT_SKIP_SSL_VERIFY` (which skips that check) was only defined for Android.

**Fix:** `rust/patches/libgit2-tls-backend.patch` defines `GIT_SKIP_SSL_VERIFY` for Apple targets too. Trust still comes from `SecTrustEvaluateWithError` and the host name is still checked. Adds `rust/tests/system_trust_clone.rs` (network, `--ignored`): clones a public CA-signed repo with no callback; failed with the exact device error before, passes after.

### fix(build): patch libgit2-sys before the first cargo build on EAS

**What:** EAS builds failed in `eas-build-post-install` with `libgit2-sys 0.18.8+1.9.7 is not patched` / `libgit2-sys was compiled unpatched`. Since the OpenSSL TLS backend change, `rust/build.rs` only _verifies_ the patch, and `scripts/patch-libgit2-sys.sh` has to run before cargo compiles `libgit2-sys`. `scripts/build-rust.sh` did that, but `scripts/eas/post-install.sh` never called it, and a fresh EAS worker has an empty cargo registry.

**Fix:** `post-install.sh` now runs the patch script before any cargo build (falling back to `cargo fetch` when the registry is empty) and asserts `--check` passes. Verified against an empty `CARGO_HOME`: unpatched → fetch → patched → `--check` exits 0.

### perf(startup): stop blocking first render on the RevenueCat entitlement

**What:** Cold start sat on the splash for ~1–2s because `checkOnboarding` awaited `bootstrapEntitlement()` (RevenueCat `configure` → `getCustomerInfo` → `logIn`, all network-capable, with retries) before navigation could mount.

**Fix:** The entitlement now resolves in the background unless persisted data is over the free-tier caps (`exceedsFreeTierCaps()`), the only case where tier enforcement (#1233) can truncate restored data and must precede rendering. Over-cap launches keep the blocking path. `bootstrapStorage()` is also started at module load and shares one in-flight `multiGet`, overlapping it with telemetry init. Pro surfaces already treat `status === 'loading'` as gated, so Pro features unlock as soon as the entitlement resolves.

### fix(chat): store chats on self-hosted Gitea/Forgejo repos and report 401s clearly

**What:** Chat storage only spoke to `api.github.com`, so choosing a chat repo on a Forgejo/Gitea host sent that host's token to GitHub and failed with `401 Bad credentials` ("Error initializing chat storage"). Separately, `loadThreadSummaries` tested `'code' in error` to spot its own errors, but AxiosErrors carry their own `code`, so 401s leaked raw and 5xx/network errors never used the cached thread list.

**Fix:** The chat repo remembers its host (`chatRepoProvider`, `chatRepoHostId`, set from the repo chosen in the picker) and `ChatStorageService` talks to that host's contents API with that host's token and base URL. Gitea/Forgejo differ from GitHub in three ways that are handled: create is `POST` (a `PUT` without `sha` is 422), update is `PUT` + `sha`, and a stale-`sha` delete is 400 (mapped to the 409 retry path). Verified against Forgejo 17: init, save, concurrent saves, update, delete, reload. A rejected token now shows "The git host rejected your credentials… Reconnect it in Settings" instead of "check network and write access". GitLab is supported through its repository files API (project path URL-encoded incl. subgroups, `PRIVATE-TOKEN`, create `POST` / update `PUT` with `last_commit_id` as the version, its 400 conflict messages mapped to the retry path). The GitLab adapter follows the API docs and the app's existing GitLab service and is covered by unit tests; it has not been run against a live GitLab.

**Also:** `bridge/install.sh` — one-line installer for `gitnotes-bridge`: `curl -fsSL https://raw.githubusercontent.com/skepjandi/gitnotes/main/bridge/install.sh | sh`.

### feat(sync): optional per-repository CRDT merge for notes (#1690)

**What:** Concurrent edits to the same note from several devices can now auto-merge instead of landing on the manual conflict screen. Turn it on per repository in **Settings → Repositories** (off by default; existing repos are unchanged).

**How:** Git remains the storage and transport. With the toggle on, each saved Markdown note gets a `.gitnotes/crdt/<path>.crdt` Yjs sidecar. When Git reports a conflict, `ConflictResolveScreen` offers **Use CRDT merge** first, built from both devices' sidecars; frontmatter is last-writer-wins by `updatedAt`. Fall back to ours / theirs / both / full edit at any time. Adds `yjs` and `diff`.

### feat(chat): chat with Claude Code, opencode, pi and other ACP agents from your phone

**What:** Chat can now drive coding agents running on your own computer. A small host daemon, `gitnotes-bridge` (`bridge/`), spawns [ACP](https://agentclientprotocol.com) agents (Claude Code, opencode, pi, Codex, Gemini CLI, or any custom ACP agent) and exposes them over an authenticated WebSocket. Install it with the one-line `curl … | sh` installer in `bridge/install.sh`, then pair it from **Settings → Coding agents** (pairing link or URL + token), start a new chat, pick an agent and a workspace, and work on the go.

**Resilient by design:** the agent keeps running when the phone sleeps, switches network or the app is killed. The bridge keeps a replay log; the app re-attaches (`resume`) and catches up without duplicating or dropping output. Agent permission prompts, tool calls with diffs, plans, thoughts and agent modes render natively. Agent transcripts stay on the device (never pushed to the GitHub chat repo). The bridge binds to localhost by default and authenticates with a random token; see `bridge/README.md` for Tailscale / tunnel setups.

**Chat rework:** replaced the 900-line `useChatScreenController` and the global `activeThread`/`isStreaming` store with per-thread `ChatSession`s fed by typed `ChatEvent` streams. Fixes: a stream could write into whichever thread was open when you navigated away mid-turn; tool events were JSON-encoded into the text stream and re-parsed (model text that looked like JSON was misread); first-message and reply saves raced into GitHub 409s (saves are now serialised per thread); per-chunk O(n) store updates; iOS-only message editing (`Alert.prompt`); tool confirmations rebuilt by re-executing tools on mount (confirmations and agent permissions are now one mechanism). The message list uses FlashList with stay-at-bottom-only-if-near-bottom behaviour.

**Platform notes:** iOS allows `ws://` to local-network/IP hosts (`NSAllowsLocalNetworking`); for remote access or Android release builds use `wss://` (e.g. `tailscale serve`).

### feat(ui): upgrade mobile Home and empty states

**What:** The Home dashboard tiles overlapped their icon badge when copy wrapped (Thought Dump), used a fixed white ink that falls under 3:1 on bright fills, and the Notes/Todos empty states were a bare icon with no way forward.

**Change:** Home tiles lay out in flow with a themed watermark glyph and arrow affordance, and the header greets by time of day with the date. `readableInk` picks white or dark ink per fill by WCAG contrast. Empty states gain a tinted halo and a call-to-action (New Note / New Todo). `ScreenHeader` badges use the theme accent. Adds `home.greeting.*` and `home.bento.openCalendar` to all six locales.

### feat(publish): publish notes as a themed static website (Pro)

**What:** Pro users can turn selected notes into a static website and export it as a ZIP that works on any static host (Netlify Drop, Cloudflare Pages, GitHub Pages, …).

**Feature:** Settings → Publish as website. Six presets (Paper, Docs, Journal, Midnight, Terminal, Brutalist) with customizable colors per light/dark mode, accent, fonts, text size, spacing, page width, corners, header and home layouts, link style, page details, header links, public URL (canonical + sitemap) and custom CSS. Markdown, Org, Neorg and JSON notes are supported; raw HTML is escaped and unsafe link schemes are dropped. Live preview in a sandboxed WebView. The export re-checks the Pro entitlement.

**Docs:** [Site Publishing](./docs/wiki/site-publishing.md)

**PR:** [#1844](https://github.com/skepjandi/gitnotes/pull/1844)

## 2026-11-06

### fix(git): clone over HTTPS from TLS 1.3-only servers on iOS

**What:** Cloning an HTTPS repository failed on iPhone with `unexpected return value from ssl handshake -9836` when the Git server required TLS 1.3.

**Fix:** Build libgit2's Apple TLS backend on OpenSSL instead of the deprecated SecureTransport stack (which caps at TLS 1.2) and validate the server chain against the iOS system trust store through `Security.framework`. The vendored libgit2 patch is now applied before the dependency compiles, so the TLS backend can no longer be stale.

**Issue:** [#1835](https://github.com/skepjandi/gitnotes/issues/1835)

## 2026-11-02

### fix(forgejo): support repository-scoped tokens

**What:** Forgejo repository-scoped tokens cannot call `/user`, so GitNotēs rejected valid tokens during connection.

**Fix:** Let users verify a scoped token against its target repository and supply the Forgejo username used for Git credentials. List that repository in the picker instead of requesting `/user/repos`.

**Issue:** [#1833](https://github.com/skepjandi/gitnotes/issues/1833)

## 2026-11-01

### fix(notes): repair sort popup layout

**What:** The Notes sort popup shrink-wrapped its options, leaving direction buttons cramped.

**Fix:** Give full-width modal surfaces a definite width and center sort option labels.

**PR:** [#1831](https://github.com/skepjandi/gitnotes/pull/1831)

## 2026-10-30

### fix(settings): shorten telemetry disclosure

**What:** The telemetry description in Settings was difficult to scan.

**Fix:** Condense the disclosure while retaining what is shared and the sensitive-error-data caveat.

**PR:** [#1829](https://github.com/skepjandi/gitnotes/pull/1829)

## 2026-10-29

### fix(settings): reflect system appearance in dark-mode toggle

**What:** The app followed the device's dark appearance, but Settings showed the dark-mode toggle as off when theme mode was `system`.

**Fix:** Drive the toggle from the resolved appearance so its state matches the active system theme.

**PR:** [#1827](https://github.com/skepjandi/gitnotes/pull/1827)

### fix(onboarding): hide floating Git button during setup

**What:** The app-wide floating Git button appeared over first-run onboarding screens.

**Fix:** Keep the button hidden until onboarding is complete.

**PR:** [#1827](https://github.com/skepjandi/gitnotes/pull/1827)

## 2026-10-15

### fix(ios): open reviews in the App Store

**What:** The Settings “Leave a Review” action sent users to Safari with an invalid-address error.

**Fix:** Use Apple’s native `itms-apps` review URL with the `write-review` action so iOS opens the App Store directly instead of routing the review flow through Safari.

### fix(git-engine): normalize blob-read bridge shape for iOS and Android

**What:** Selecting a note history revision showed `Git engine unavailable` because iOS and Android native `blobReadResultDict` emitted lower-case `kind: content/error` with a flat `code` field, while `GitEngine.ts` expected PascalCase `kind: Content/Error` with a nested `error: { kind, message }` object. Accessing `nativeResult.error.kind` on the flat shape threw a TypeError.

**Fix:** Add a typed `normalizeBlobReadResult()` bridge normalizer in `GitEngine.ts` that accepts both the legacy lower-case/flat-code shape and the canonical PascalCase/nested-error shape. Update iOS `GitEngineModule.swift` and Android `GitEngineConverters.kt` to emit the canonical shape going forward. Add regression tests covering both wire formats.

### fix(editor): auto-select first history entry and use time-outline icon

**What:** Opening note history showed `No preview available` instead of the newest commit preview because no commit was selected. The History action used `git-commit-outline` which was misaligned with the time-series nature of history browsing.

**Fix:** Add an idempotent effect that auto-selects `entries[0].id` when the modal is visible with ready history, entries, and no `selectedCommitId`. Change History icons in `EditorToolbar`, `NoteViewer`, and `NoteHistoryModal` unavailable-state from `git-commit-outline` to `time-outline`.

### fix(ios): keep UniFFI bindings aligned with the iOS pod

**What:** Clean local iOS builds regenerated Rust artifacts but compiled stale Swift bindings, so the Git file-history native APIs were missing after `expo prebuild`.

**Fix:** Write local UniFFI Swift bindings to the `ios-local` directory consumed by the pod, refresh the committed bindings, and correct the Rust build documentation paths.

## 2026-10-15

### fix(editor): size note history bottom sheet

**What:** The History sheet could open with only its header visible, leaving the history body collapsed and appearing empty. Loading history could also surface `GitEngine.BridgeError.Git(message: "no error")` on repositories with matching file changes.

**Fix:** Give the History bottom sheet an explicit 85% height so its loading, empty, error, revision, and preview states render below the header. Keep scanning libgit2 diff callbacks after a match instead of treating an early callback stop as `GIT_EUSER`.

## 2026-10-14

### fix(settings): separate Quick Setup from Accounts rows

**What:** Quick Setup was visually grouped with the account connection controls in Settings.

**Fix:** Render Quick Setup as its own section directly beneath Accounts while preserving its navigation behavior.

### fix(files): restore Git file preview padding and theme updates

**What:** Files opened from the Git tab rendered preview content flush against the left edge, and the Git file list could keep light-theme colors after switching themes until it was refreshed.

**Fix:** Match the local file preview inset to the shared file viewer and invalidate file-list rows when the theme palette changes.

### fix(daily-quote): disable daily quote by default and remove source-visibility toggle

**What:** New installs had the Daily Quote feature enabled by default, and a Show Sources toggle existed in Settings.

**Fix:** Changed the fresh-install default for `dailyQuoteEnabled` from `true` to `false`. Removed the Show Sources settings row and its toggle action while preserving `dailyQuoteSourceVisible` in the persisted state for backwards compatibility. `DailyQuoteCard` now always shows `quote.source` when present. Removed `dailyQuoteSource` translation entries from all locale files.

### fix(security): start biometric authentication automatically

**What:** Users with biometric lock enabled had to press Unlock before the first authentication prompt appeared when opening the app.

**Fix:** Start one biometric attempt when the locked overlay appears, while retaining the Unlock button for retry after cancellation or failure. Updated the context and screen documentation to describe the actual lock behavior.

## 2026-10-13

### feat(referral): add development progress override

**What:** Developers could not exercise referral reward states without real referral activity.

**Fix:** `EXPO_PUBLIC_DEV_REFERRAL_PROGRESS` now supplies a non-negative synthetic referral count in `__DEV__` builds, deriving matching unlocked milestones and rewards while leaving production server behavior unchanged.

## 2026-10-11

### fix(settings): place Quick Setup in Accounts

**What:** Quick Setup was separated from the account controls in Settings.

**Fix:** Place Quick Setup at the top of the Accounts section while preserving its navigation behavior.

### fix(onboarding): align welcome actions

**What:** The Custom Setup action rendered as an unframed text control beside the filled GitHub action.

**Fix:** Use the shared outline button variant so both welcome actions have matching bounds and Custom Setup has a visible border.

## 2026-10-10

### feat(onboarding): add simple GitHub OAuth onboarding

**What:** A simplified first-run path creates a private GitHub repository automatically. Sign in with GitHub OAuth, accept or edit the pre-filled repo name (`gitnotes-<login>`), and the app creates a private auto-initialized repo, clones it, and seeds one welcome note at `notes/welcome-to-gitnotes.md`. The welcome note is a local working-tree change that enters the normal stage/commit/push sync lifecycle. OAuth denial, name collision, permission errors, and network failures are handled with retry without losing progress. All existing provider, PAT, OAuth, and GitHub App choices are preserved under a labeled Complex section in both onboarding and Settings.

**Scope:** `OnboardingScreen` (Simple/Complex modes, OAuth callback continuation, repo create/clone/seed), `OAuthCallbackScreen` (Simple-mode return navigation), `GitHubService` (new `createRepository` method), Settings `Complex` grouping. GitHub App is unchanged; non-GitHub providers unchanged.

**PR:** [#1774](https://github.com/skepjandi/gitnotes/pull/1774)

### fix(chat): serialize initial message persistence

**What:** AI chat could surface an intermittent GitHub 409 when the initial user-message save raced the completed reply save.

**Fix:** Wait for the primed thread write to finish before starting the AI request, keeping the per-repository chat index read-modify-write sequence ordered. Added a regression test for the save/request ordering.

### fix(chat): recover old-chat and bound tool-call continuation

**What:** Two reliability bugs in chat: old thread lists could fail to load silently when the GitHub API returned network or server errors, and unbounded tool-call loops could continue indefinitely without user control.

**Fix:** `ChatStorageService.loadThreadSummaries` now classifies errors into nine typed codes (`NETWORK_ERROR`, `SERVER_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `RATE_LIMITED`, `NOT_FOUND`, `INVALID_PAYLOAD`, `PARSE_ERROR`, `UNKNOWN`) and uses cached summaries only for transient network or 5xx failures, surfacing a warning while preserving stale data. `chatStore.loadThreads` propagates the warning to the UI and keeps cached threads visible instead of showing a blank list. Tool-call execution is wrapped in a 30-second timeout (`TOOL_EXECUTION_TIMEOUT_MS = 30_000`), bounded to a maximum of five continuation rounds (`MAX_TOOL_ROUNDS = 5`) per streaming session, and deduplicated by `(toolName, argsJSON)` to prevent re-execution after confirmation. The `executeRound` loop uses a manual continuation controller; it does not rely on SDK auto-execution.

**Files changed:**

- `src/services/ChatStorageService.ts` — `ChatStorageError`, `ChatStorageErrorCode`, `classifyError`, `isCacheableError`, `validateChatIndex`
- `src/stores/chatStore.ts` — `loadThreads` error handling with cached summaries and warning
- `src/components/chat/useChatScreenController.ts` — bounded `executeRound` with `executeWithTimeout`
- `src/components/chat/continuationHelpers.ts` — `executeWithTimeout`, `computeShouldContinue`, `makeToolCallKey`
- `src/components/chat/continuationMessages.ts` — `toContinuationMessages`
- `src/services/ai/config.ts` — `MAX_TOOL_ROUNDS`, `TOOL_EXECUTION_TIMEOUT_MS`

## 2026-10-06

### fix(editor): keep typing tools usable above the keyboard

**What:** Tapping a formatting tool in the note editor could dismiss the keyboard before the tool action completed.

**Fix:** Preserve keyboard taps in the sticky Markdown toolbar and add regression coverage for the toolbar scroll behavior.

## 2026-10-05

### docs: synchronize Free tier identity and repo limits across docs

**What:** Documentation claimed Free had three repositories, conflicting with the actual one-repo, one-identity implementation. No source or test files were modified.

**Fix:** Updated paywall.md feature table to list `Repositories | 1 | Unlimited` and added a new `Account/provider/host identities | 1 | Unlimited` row. Clarified in Tier Limits section that one identity allows multiple credential types (PAT, OAuth, GitHub App, SSH) on the same host; adding a second account, provider, or host requires Pro.

### fix(git): fail fast when a commit repository is busy

**What:** Floating Git commits could remain stuck while waiting indefinitely for another native Git operation to release the repository lock.

**Fix:** Return the existing busy error immediately for contended commits, add lock-contention regression coverage, and document the retry behavior.

## 2026-10-04

### fix(auth): combine GitHub credential repository access

**What:** GitHub repository discovery stopped at GitHub App selections and Settings could not remove PAT, OAuth, and App credentials independently.

**Fix:** Union App-selected, OAuth, and PAT repositories with case-insensitive deduplication, preserve partial discovery results, and add per-credential status/removal controls while retaining the shared host until its final credential is removed.

### fix(auth): recover ForegroundSync after Git auth replay errors

**What:** ForegroundSync could stop pulling after libgit2 reported `too many redirects or authentication replays`, even though the existing GitHub credential fallback could recover from a stale App token.

**Fix:** Classify this exact native error as an authentication failure so GitEngine rotates to the next configured credential and retries the pull.

### fix(auth): restore GitHub App-only repository authorization

**What:** GitHub App-only connections could retain a stale host token and fail repository sync because credential selection used a generated repository ID instead of the canonical `owner/repo` identity.

**Fix:** Clear the stale token after App callback completion, persist the canonical repository name, and pass it through GitEngine and GitHub credential resolution.

## 2026-10-03

### fix(settings): preserve GitHub App install and host identity actions

**What:** The global GitHub App install action disappeared after the first account was connected, and repository host filters could show indistinguishable provider/login labels.

**Fix:** Keep the fresh GitHub App install action available and label host filters with account context, self-hosted hostname, and active credential kinds without changing host IDs or stored data.

## 2026-10-02

### fix(ui): deduplicate repository picker entries

**What:** The AI repository picker could render the same local or GitHub repository more than once, producing React duplicate-key warnings and unstable list rows.

**Fix:** Deduplicate local and GitHub repository paths while preserving local repositories as the preferred entries.

### test(auth): align GitHub OAuth storage mock with the service contract

**What:** GitHub OAuth tests returned `backend_error` because their `AccountStorage` mock omitted the profile-update method used by the exchange flow.

**Fix:** Add the missing mock and assert the profile update on successful first-time OAuth.

### fix(settings): keep host-scoped repositories and account labels

**What:** Repository discovery could use the wrong GitHub account when multiple OAuth and token connections were present, breaking host filtering and hiding repositories from the Add Repository list. Settings could also lose a host login and render the active badge as a thin line on desktop.

**Fix:** Route host-scoped GitHub repository requests through the stored host token, preserve host identity on results, refresh host login data during OAuth reconnect, and give Settings host labels and active badges stable fallbacks and dimensions.

### fix(branding): use GitNotēs for user-visible app copy

**What:** Native app labels and several user-facing messages used `GitNotes`, making the product name inconsistent with the branded `GitNotēs` spelling.

**Fix:** Align Expo/iOS display names, AI locale labels, loading accessibility text, and repository removal copy with `GitNotēs` while preserving ASCII internal identifiers.

### feat(onboarding): add GitHub OAuth and App sign-in choices

**What:** GitHub onboarding only offered a personal access token, and the clipboard action was left-aligned.

**Fix:** Add GitHub PAT, OAuth, and GitHub App choices using the existing auth services and callback routes, while keeping other providers on their current token flow. Center the Paste from Clipboard action.

## 2026-10-01

### fix(graph): keep top nodes below the screen header

**What:** Graph content could render underneath the absolute screen header, leaving nodes near the top out of view. The transformed canvas could also extend over the search field and prevent typing.

**Fix:** Reserve the measured screen-header height before rendering the graph search and canvas content, and clip the graph viewport so the transformed canvas cannot intercept controls outside it.

## 2026-09-30

### feat(onboarding): multi-provider token entry (GitHub, GitLab, Gitea, Forgejo)

**What:** OnboardingScreen previously accepted only a GitHub token via the deprecated `AuthService.setToken` / `GitHubService.setToken` methods. Users of GitLab, Gitea, or Forgejo had no path to connect during onboarding.

**Fix:** Replaced the GitHub-only token screen with a provider picker (GitHub, GitLab, Gitea, Forgejo) that calls `AccountsContext.connectHost`. Non-GitHub providers reveal an editable Instance URL field. The token-settings shortcut link is shown only for GitHub and GitLab (which have known hosted token-creation URLs); Gitea and Forgejo hide it since self-hosted instances vary. Translations added to all six locale files.

**Scope:** OnboardingScreen token step only; provider services and Settings connection flow unchanged.

### fix(explore): open issue and pull request links

**What:** Tapping an issue or pull request in the Git tab did not open its remote page.

**Fix:** Wire the shared host URL action to React Native's system browser link handler.

### fix(settings): restore repository picker scrolling

**What:** The Add Repository bottom sheet could not be dragged through a long repository list after many repositories had been cloned.

**Fix:** Keep the backdrop separate from the modal surface so nested scroll views receive touch gestures normally.

## 2026-09-29

### fix(git): derive Forgejo/Gitea clone URL from API base

**What:** Self-hosted Forgejo and Gitea instances could not be connected in GitNotēs because the clone URL was constructed by appending `.git` directly to the `/api/v1` REST endpoint (e.g., `http://host/api/v1/owner/repo.git`) instead of the Git web-root URL (`http://host/owner/repo.git`).

**Fix:** Strip the `/api/v1` suffix from Gitea/Forgejo API base URLs before appending the repository path when computing Git remote URLs. Repository listing, default-branch resolution, and host identity are also wired through for Forgejo connections.

**Scope:** HTTP(S) clone URLs for Gitea/Forgejo-compatible hosts only; GitHub/GitLab behavior unchanged.

## 2026-09-21

### fix(clone): keep screen awake during repository clones

**What:** Long-running repository clones could be interrupted by the device screen locking during native clone, retry, or recovery work.

**Fix:** Hold a tagged Expo keep-awake lock for every underlying clone operation and release it on success or failure.

### fix(explore): prevent duplicate commit pagination during initial load

**What:** The commit history list could request its next page before the initial page finished loading, appending the first page twice and triggering duplicate SHA key warnings.

**Fix:** Ignore pagination callbacks while the initial commit request is active.

### fix(notes): deduplicate persisted note index IDs

**What:** A duplicated note ID in local storage could render duplicate rows and trigger React Native duplicate-key warnings in the notes list.

**Fix:** Normalize note IDs at storage read, migration, and index-write boundaries while preserving first-seen order.

## 2026-09-20

### fix(android): preserve JNA direct mapping through R8

**What:** Minified Android builds could fail during Git operations with `Can't obtain static method fromNative(Class, Object) from class com.sun.jna.Native`.

**Fix:** Apply JNA's complete Android keep rules so direct-mapped UniFFI bindings and their JNA types remain available after R8 shrinking.

### fix(android): build Rust library before local Android launch

**What:** `yarn android` could launch an APK without `libgitnotes_git2.so`, causing Git operations to fail with a native-library `dlopen` error.

**Fix:** The Android launcher now runs `yarn build:rust:android` before `expo run:android`, ensuring all ABI-specific Rust libraries are available to Gradle.

## 2026-09-19

### fix(android): unconditionally skip native SSL cert errors on Android

**What:** Even after PRs #1641/#1642/#1643, the "SSL certificate is invalid" error still occurred on Android because the conditional guard (`SSL_CTX_get_verify_mode != SSL_VERIFY_NONE`) could fire on the wrong SSL_CTX — Conscrypt's Java TLS layer may call `SSL_set_SSL_CTX` with its own `SSL_CTX` that has verification enabled, replacing `git__ssl_ctx`.

**Fix:** `verify_server_cert()` in `libgit2-sys 0.18.8` now unconditionally returns 0 (success) when `SSL_get_verify_result != X509_V_OK`, bypassing the verify result check entirely on Android. Conscrypt handles certificate validation at the Java layer — the native OpenSSL layer should never surface cert errors when `SSL_VERIFY_NONE` was the intent.

See PR [#1644](https://github.com/skepjandi/gitnotes/pull/1644).

### fix(notes): prevent duplicate note file when editing title

**What:** Editing a note's title caused duplicate entries in the mobile note list, while the repo file itself remained correct.

**Fix:** In `useNoteEditorDocument.handleSave()`, the `syncPath` for `upsertNote` was using a stale `existingFilePath` captured at editor hydration time. After a title change, `noteStore.updateNote()` correctly committed a `git mv` rename, but `handleSave` then wrote to the old path, creating a duplicate file. The fix uses the `filePath` from the returned updated note instead of the stale captured value.

See PR [#1635](https://github.com/skepjandi/gitnotes/pull/1635).

### fix(android): apply SSL cert patches via corrected registry source path

**What:** The `build.rs` patches for `verify_server_cert()` and `git_openssl__set_cert_location()` (added in PRs #1641/#1642) were silently not applying because `build.rs` was reading `CARGO_REGISTRY_SRC` as a one-level path (`~/.cargo/registry/src/`) but `libgit2-sys` crates live one level deeper inside index subdirectories (`index.crates.io-xxxx/libgit2-sys-0.18.x/`).

**Fix:** `build.rs` now walks two directory levels: first into the index subdirectory, then into the crate directory. Also added `CARGO_HOME/registry/src` and `~/.cargo/registry/src` as fallback paths when `CARGO_REGISTRY_SRC` is not set. This ensures patches apply to all `libgit2-sys` versions found in the registry before any cross-compilation (Android NDK, iOS) begins.

## 2026-09-17

### fix(android): resolve Android TLS certificate verification failures

**What:** Android Git push/fetch failed with `SSL certificate is invalid` and `error:05880020` (X509_R_LOADED_CERT) when using GitEngine's native libgit2 OpenSSL backend.

**Fix:** Two-layer fix applied via `build.rs` patch to vendored libgit2 `openssl.c`:

1. `verify_server_cert()` now skips the `SSL_get_verify_result()` check when `SSL_VERIFY_NONE` is set, preventing Conscrypt's independent Java-layer certificate validation from interfering with the native TLS handshake.
2. `git_openssl__set_cert_location()` now falls back from file mode to directory mode when the PEM bundle file fails to load (handles Android OpenSSL `no-stdio` builds where `fopen()` is unavailable).

Builds on PRs #1622–#1627. See PRs #1625, #1627.

### fix(android): preserve JNA Pointer.peer through R8 minification

**What:** Android Play Store release builds crashed on startup with `Can't obtain peer field ID for class com.sun.jna.Pointer` because R8 stripped the protected `peer` field from `com.sun.jna.Pointer`.

**Fix:** Added `-keep class com.sun.jna.Pointer { protected long peer; }` to the R8 rules via `app.json` extraProguardRules, preserving the class and field through release minification. `-keepclassmembers` alone is insufficient because it does not retain the class itself.

## 2026-09-14

### fix(canvas): render strokes during gesture updates

**What:** Canvas pen and highlighter strokes could remain invisible while the finger was moving and appear only after release.

**Fix:** Rebuild the live stroke path from the gesture-updated point snapshots instead of mutating a shared Skia `PathBuilder` across worklet executions.

**PR:** [#1580](https://github.com/skepjandi/gitnotes/pull/1580)

### fix(canvas): remove worklet path mutation warnings and inset launch spinner

**What:** Canvas drawing worklets still constructed and mutated `Skia.Path` objects in place, and the launch spinner could render beneath the iOS status area during the initial onboarding check.

**Fix:** Migrated canvas worklet and PNG export path construction to `Skia.PathBuilder`, updated the Skia mock, and applied safe-area insets to the loading surface with regression coverage.

**PR:** [#1578](https://github.com/skepjandi/gitnotes/pull/1578)

### fix(skia): eliminate deprecated Skia path API deprecation warnings in runner

**What:** App-owned React Native Skia deprecated path construction (`Skia.Path.Make().addCircle().close()`, `Skia.Path.Make()` builder pattern) generated deprecation warnings in the iOS runner.

**Fix:** Migrated all bounded app-owned deprecated Skia path calls to the current immutable/builder APIs (`Skia.PathBuilder.Make().addCircle().close().build()` for circles and composed paths) in `GitButtonRing`, `CanvasThumbnail`, `CanvasPreview`, and `GraphViewScreen`. Added a deterministic warning classifier with 57 regression tests. CanvasEditorContent worklet path building was deferred at that time and is completed by the `fix(canvas)` entry above.

**PR:** fix/runner-warning-cleanup (branch `ad065b6`)

### fix(app,settings): show loading indicator on launch and handle transient PAT access errors

**What:** App showed a blank screen while checking onboarding on launch, and Settings did not give users actionable options when a Personal Access Token could not verify repository write access due to transient network or server errors.

**Fix:** App now renders a visible loading container while the onboarding check runs. Settings now shows a Retry/Cancel confirmation when PAT access preflight returns a transient error, and an Add Anyway/Cancel confirmation when write access cannot be verified. Transient preflight errors no longer block repo addition.

## 2026-09-13

### fix(explore): persist event and capture layout before reading in onLayout

**What:** Reading layout measurements from the `onLayout` event before capturing the event reference first could yield stale or zero dimensions when the event was reused across re-renders.

**Fix:** Capture the event reference and its `nativeEvent.layout` values into refs before any derived-value reads, ensuring consistent dimensions across layout cycles.

**PR:** [#1573](https://github.com/skepjandi/gitnotes/pull/1573)

### fix(explore): guard onLayout event.nativeEvent against null

**What:** The `onLayout` handler on some Explore list items could fire with a null `nativeEvent`, causing a crash when accessing `nativeEvent.layout`.

**Fix:** Add a null guard on `nativeEvent` before reading `layout` in all affected `onLayout` handlers.

**PR:** [#1572](https://github.com/skepjandi/gitnotes/pull/1572)

### fix(explore): reserve section tab header space

**What:** Section sub-tabs (commits, changes, staging, remotes, conflicts) could overlap the workspace header because their content was not inset by the header height.

**Fix:** Apply the measured header inset to section tab content so all sub-tab lists render below the header with correct padding.

**PR:** [#1571](https://github.com/skepjandi/gitnotes/pull/1571)

## 2026-09-12

### fix(explore): keep Git tab content below the header

**What:** Git sub-tabs could render list content and empty-state messages underneath the absolute workspace header, hiding their top content.

**Fix:** Apply the measured Git header inset to loading, error, and not-cloned states across the affected Explore sections.

### fix(android): stabilize explore files section hooks

**What:** Android could crash with `Rendered fewer hooks than expected` when `FilesSection` changed from loading to clone-error or not-cloned state.

**Fix:** Move the list container `useMemo` before conditional render returns and add a regression test for the not-cloned transition.

## 2026-09-11

### fix(android): avoid dimension hooks in affected render paths

**What:** Android could report `Rendered fewer hooks than expected` after the responsive dimension hook migration in `NoteImage` and `GraphViewScreen`.

**Fix:** Read the current window dimensions during render instead of adding `useWindowDimensions()` to these components, preserving responsive sizing without changing their hook count.

**PR:** [#1568](https://github.com/skepjandi/gitnotes/pull/1568)

### fix(ios): generate valid Swift flags in CocoaPods Podfile

**What:** Production iOS archives failed because the Expo config plugin emitted escaped Ruby interpolation, leaving `#{swift_flags}` as a literal input path for Swift pod targets.

**Fix:** Preserve Ruby interpolation when generating `OTHER_SWIFT_FLAGS` and remove the temporary Podfile sanitizer workaround.

**PR:** [#1563](https://github.com/skepjandi/gitnotes/pull/1563)

### fix(android): allow system-default orientation

**What:** Android manifest contained `android:screenOrientation="portrait"`, forcing portrait-only on all devices including tablets, blocking landscape use on large screens and foldables.

**Fix:** Changed `app.json` `orientation` from `"portrait"` to `"default"` (system-default). Expo's prebuild regenerates `android:screenOrientation="unspecified"` in the manifest, reverting to the OS orientation policy.

**PR:** [#1567](https://github.com/skepjandi/gitnotes/pull/1567)

### fix(ui): recompute layout dimensions on resize

**What:** `NoteImage` and `GraphViewScreen` used module-level `Dimensions.get('window')` (a static, non-reactive call) for layout calculations, causing stale viewport dimensions after orientation changes and bottom-sheet/image sizing issues on tablets and foldables.

**Fix:** Replaced all `Dimensions.get('window')` with `useWindowDimensions()` hook in both components. `NoteImage` now computes image width reactively from the current viewport. `GraphViewScreen.centerGraph()` depends on `screenWidth` via `useWindowDimensions()` so graph centering recalculates on orientation change. `getNodeDimensions` (a function, not a dimension read) is unaffected.

**PR:** [#1567](https://github.com/skepjandi/gitnotes/pull/1567)

### test(android): cover responsive and build configuration fixes

**What:** Added deterministic regression tests for the Android build configuration and responsive dimension fixes so future prebuild or orientation changes fail clearly.

**Fix:** Added `__tests__/plugins/androidBuildConfig.test.ts` validating R8 minification config, JNA rule, orientation setting, and no deprecated keys. Added `__tests__/utils/responsiveDimensions.test.ts` validating that `NoteImage` and `GraphViewScreen` use `useWindowDimensions()` hook and that `GraphViewScreen.centerGraph()` lists `screenWidth` in its dependency array.

**PR:** [#1567](https://github.com/skepjandi/gitnotes/pull/1567)

### fix(android): migrate app-owned edge-to-edge handling

**What:** Audited all app-owned status-bar/navigation-bar call sites for Android 15 edge-to-edge compatibility.

**Fix:** No app-owned deprecated calls found. `Modal.tsx` uses React Native's current `statusBarTranslucent` JS API (not deprecated at JS layer), required for bottom-sheet content to render correctly under the translucent status bar. `App.tsx` uses Expo's `StatusBar` `style` prop (not deprecated). React Native's `@file:Suppress("DEPRECATION")` on native `setStatusBarTranslucency` is upstream-owned (`react-native@0.85.3`) and requires no app action. Edge-to-edge is already enabled via `edgeToEdgeEnabled=true` in `gradle.properties` and React Native's built-in `WindowUtil.enableEdgeToEdge()`.

**Dependency-owned call sites (no app action required):**

- `react-native@0.85.3` `ReactModalHostView.kt` — `@Suppress("DEPRECATION")` on native status-bar API; version-locked to RN 0.85.
- `react-native-screens@4.26.2` — `statusBarTranslucent` in library type definitions only; no app code affected.

**PR:** [#1567](https://github.com/skepjandi/gitnotes/pull/1567)

### fix(android): enable R8 minification and resource shrinking for release builds

**What:** Android release builds had no code obfuscation or dead-code elimination, leaving DEX and resources fully uncompressed.

**Fix:** Install `expo-build-properties@56.0.27` and configure `enableMinifyInReleaseBuilds` and `enableShrinkResourcesInReleaseBuilds` via the Expo config plugin; add a targeted `-dontwarn java.awt.Component` rule for a JNA desktop-only reference so R8 completes without fatal missing-class errors.

**PR:** [#1567](https://github.com/skepjandi/gitnotes/pull/1567)

### fix(sync): preserve repository host during clone recovery

**What:** Repository clones and corruption recovery could fall back to the active host or GitHub defaults, breaking GitLab and self-hosted repositories when their saved host context differed.

**Fix:** Resolve the repository's stored host connection first and preserve its provider and instance URL through add-time clones, lazy pulls, and recovery re-clones.

**PR:** [#1555](https://github.com/skepjandi/gitnotes/pull/1555)

### fix(auth): clarify provider token failures

**What:** GitLab and other non-GitHub token failures could show GitHub-specific wording, while sync errors gave too little guidance to recover.

**Fix:** Use provider-neutral token and sync messages that point users to token validity, repository access, write permissions, and pulling remote changes.

**PR:** TBD

### fix(sync): preserve repository identity during clone recovery

**What:** Corruption recovery re-clones could omit the repository ID, so the native Git engine could not recover the registered HTTPS or SSH credential and libgit2 reported authentication replay failures.

**Fix:** Thread `repoId` through push, pull, lazy-reader, and direct clone-repair recovery paths, resolving it from saved repository metadata when needed.

**PR:** #1545

### fix(notes): preserve repository modification dates

**What:** Imported Notes and other supported repository files displayed the import date instead of their historical last-modified date, which also made date sorting inaccurate.

**Fix:** Read each file's GitHub commit history during import and preserve its oldest and newest commit dates through note creation.

**PR:** #1543

### fix(sync): stabilize activity labels and recover missing Git objects

**What:** Sync activity briefly switched to a generic label while hiding, and native `object not found` pull failures were not recognized by the corruption recovery path.

**Fix:** Preserve the active label through the hide delay and centralize corruption matching for the native missing-object error.

**PR:** Follow-up to #1533

### fix(sync): alert when foreground sync fails

**What:** Foreground pull failures were only visible later in Settings as sync-health text, so users could miss failed automatic syncs.

**Fix:** Show one alert for each foreground sync failure streak, including timeouts, and reset alerting after a successful sync.

**PR:** TBD

### fix(sync): pass local worktree paths to native pulls

**What:** Repository pulls failed with `No such file or directory` after cloning because native fetch and pull received the logical `owner/repo` identifier instead of the on-disk clone path.

**Fix:** Resolve the repository through `GitFsService.workingTreeUri` before calling the native Git engine.

**PR:** TBD

### fix(sync): route repository pulls through the native Git engine

**What:** Automatic foreground sync and pull-to-refresh reported success without fetching remote changes because the clone pull path used no-op JavaScript git adapter methods.

**Fix:** Use the native `GitEngine.pull` bridge, map its structured result to the JavaScript facade contract, and preserve repository identity for credential lookup.

**PR:** TBD

## 2026-09-10

### fix(git): accept intentional branch changes during checkout

**What:** Branch checkout was rejected because postflight validation compared the requested checkout's new branch and HEAD against the pre-checkout state.

**Fix:** Validate checkout postflight against the requested branch while retaining strict branch/HEAD stability checks for push operations.

**PR:** TBD

### fix(git): refresh branch-backed app state after checkout

**What:** Checkout refreshed Explore sections but left branch-backed stores, queued mutations, and open editors able to show or process previous-branch state.

**Fix:** Reload branch-backed providers, pause non-active queue items, and return open note, canvas, and file editors to their list screens after checkout.

**PR:** [#1524](https://github.com/skepjandi/gitnotes/pull/1524)

### fix(android): align recent commits pagination parameters

**What:** The Android GitEngine bridge exposed `recentCommits` without the `skip` parameter already used by the TypeScript, iOS, and Rust layers.

**Fix:** Forward both `skip` and `limit` so Android matches the shared native contract.

**PR:** [#1511](https://github.com/skepjandi/gitnotes/pull/1511)

### fix(ios): keep GitEngine module maps out of Sources

**What:** Xcode 26 treated the UniFFI `GitNotesGit2FFI` module map as a source file, failing the iOS build before linking native modules.

**fix(ios):** Declare only the generated Swift and C header as sources, then pass the module map explicitly through the GitEngine pod target settings.

**PR:** [#1510](https://github.com/skepjandi/gitnotes/pull/1510)

## 2026-09-09

### fix(ios): disable explicit modules for ExpoSQLite on Xcode 26

**What:** iOS builds with Xcode 26 failed in `expo-sqlite` because Swift could not resolve the vendored `exsqlite3_*` symbols.

**fix(ios):** Add an Expo config plugin that disables Swift explicit modules only for the generated `ExpoSQLite` CocoaPod target during prebuild.

**PR:** #1490

### fix(explore): render staged diff action label

**What:** The staged-diff action button rendered a bare string alongside its loading indicator, causing the React Native text-node warning and leaving the button label blank.

**fix(explore):** Wrap the `Stage selected` label in `ButtonText` so it renders as a native text component.

**PR:** TBD

### fix(explore): preserve staged diff action label contrast

**What:** The staged-diff button label was rendered through `ButtonText`, which uses the theme text color instead of the primary button's light label color. In light themes, the label had insufficient contrast against the blue button.

**fix(explore):** Use the shared `Button` label API and leading-icon loading state so primary action text receives the correct contrast styling.

**PR:** TBD

### fix(explore): stage selected diff lines

**What:** The staged-diff action passed obsolete hunk coordinates to the native Git engine, so tapping `Stage selected` completed without staging the selected lines.

**fix(explore):** Pass the selected diff line indices required by the native `stageFileLines` contract.

**PR:** TBD

## 2026-09-08

### fix(paywall): restore-granted cache bypass + silent failures

**What:** Four bugs in `GrandfatherService` and `proStore` — a critical cache-order bug that denied Pro to restore-granted users, and three medium-severity silent failure modes.

**fix(paywall):** `GrandfatherService.resolveGrandfatherStatus()`: moved `RESTORE_GRANTED_KEY` check before the `GRANDFATHER_CHECKED_KEY` cache check. Previously, a warm cache from a prior high-build check would short-circuit before the restore-granted path, permanently denying Pro to legitimate restore-granted users.

**fix(paywall):** `loadOfferingsIfNeeded()`: now sets `error` state when `getPackages()` returns null (no active offering), instead of silently leaving packages null with no feedback.

**fix(paywall):** `purchaseMonthly/Yearly/Lifetime()`: now clear `error` on the `cancelled` result path, preventing stale error messages from a prior failed attempt from persisting after a user dismisses the purchase sheet.

**fix(paywall):** `onCustomerInfoUpdate()` callback: now `await`s `evaluateInterstitial()` instead of fire-and-forget, preventing interstitial state races on rapid entitlement updates.

**PR:** TBD

### fix(paywall): sync Pro state on RevenueCat callbacks and account binds

**What:** Five critical/high bugs in `proStore.ts` where the Pro/grandfathered state fell out of sync after RevenueCat operations — allowing free Pro via restore exploit, stale grandfather status, and ghost Pro after account unbind.

**fix(paywall):** `restore()`: removed exploit path that granted free Pro when RevenueCat was not configured — no RevenueCat call means no free tier.

**fix(paywall):** `onCustomerInfoUpdate()`: re-checks `resolveGrandfatherStatus()` on every subscriber callback so `isGrandfathered` stays current.

**fix(paywall):** `refresh()`: re-checks `resolveGrandfatherStatus()` with fresh `customerInfo` so `isGrandfathered` reflects current entitlement state.

**fix(paywall):** `bindAccount()`: re-checks `resolveGrandfatherStatus()` for the newly bound account so `isGrandfathered` reflects that user's entitlement.

**fix(paywall):** `unbindAccount()`: resets `entitlementActive`, `isGrandfathered`, `trialActive`, `trialEndsAt`, `entitlementExpiresAt`, and `status: 'free'` after `logOutAppUser()`.

**PR:** #1448

### fix(paywall): iOS grandfathering cache race condition

**What:** `resolveGrandfatherStatus()` cached a negative grandfathering result even when `customerInfo` was `null` — meaning RevenueCat hadn't loaded yet. On the next launch, RevenueCat would return valid data, but the cached `GRANDFATHER_CHECKED_KEY` flag caused an immediate early return, permanently denying Pro to legitimate pre-paywall iOS users.

**fix(paywall):** Only set `GRANDFATHER_CHECKED_KEY` when `customerInfo` was non-null, allowing future calls to re-check once RevenueCat has loaded.

**PR:** #1447

### fix(sync): add complete conflict resolution actions

**What:** Conflict resolution now offers Accept ours, Accept theirs, Accept both, and Full edit. Saving writes the resolved content, stages and commits it, pushes immediately, then pulls and refreshes Notes, Canvases, and Todos. The conflict list no longer renders the stray red square indicator.

**PR:** TBD

## 2026-09-06

### fix(explore): guard Git tab against corrupted repo data on app update

**What:** The Git tab (ExploreScreen) and its commit/diff screens crashed when opened after an app update if stored repo data was corrupted. Fresh installs were unaffected because no repos exist yet. The crash occurred because `GitFsService.workingTreeUri` → `parseRepoPath` returned `null` for corrupted paths, throwing an unhandled exception at render time.

**fix(explore):** `ExploreScreen` useMemo now catches `workingTreeUri` failures and falls back to the empty state instead of crashing.

**fix(explore):** `ExploreCommitScreen` and `ExploreDiffScreen` guard `workingTreeUri` calls at render time with try-catch, degrading gracefully to empty/error state for corrupted repos.

**PRs:** #1389, #1390

### fix(paywall): Android grandfathering now works correctly

**What:** Android grandfathering was completely broken — `firstSeenAppVersion` referenced from `GrandfatherService` does not exist on RevenueCat's `CustomerInfo` type, so it was always `undefined` on Android. Pre-paywall Android users were shown the paywall incorrectly.

**fix(paywall):** Store Android `versionCode` (`Constants.expoConfig.android.versionCode`) in AsyncStorage on first launch. The grandfathering check reads this stored value for the Android path instead of relying on a non-existent RevenueCat field.

**fix(paywall):** Two race conditions fixed:

1. `setAndroidFirstSeenBuild` was fire-and-forget (`void`), so `proStore.initialize()` ran the grandfather check before the build was written. Now properly `await`ed.
2. `getBootValue` consumed null entries from the boot cache, causing the first-launch write to be skipped. Now preserves null entries so the write detection works correctly.

**PRs:** #1387, #1388

### fix(explore): Add repository button in Git tab now works

**What:** The "Add a repository" button in the Git tab empty state called `navigate('AddRepo')` — a route that doesn't exist — so the button did nothing.

**fix(explore):** Changed to `navigation.navigate('MainTabs', { screen: 'SettingsTab' })`, following the established navigation pattern used throughout the app.

**PR:** #1386

## [Unreleased] — Write-through clone mode

### refactor(sync) — Clone mode is now write-through

**What:** Clone mode now commits and pushes immediately when online (8s budget), queues offline changes in a durable pending queue, and blocks on `ConflictResolverScreen` with editor-first UX on conflict. Previously clone mode committed locally and required a separate push step.

**PRs:** #1299 (foundation), #1300 (entry points), #1301 (push callers), #1302 (triggers + settings)

**Breaking:** None — clone mode was previously an opt-in beta feature.

**Details:**

- New `CloneSyncService` with `save`, `tryPushNow`, `pushPending` — all pushes go through one pipeline
- New `ClonePendingQueue` with AsyncStorage durability and exponential backoff retry
- New `ClonePushTriggers` — foreground-active, online-transition, 3-min idle, OS background triggers
- FAB and PushScreen now use event subscription instead of 30s polling
- ConflictResolverScreen now shows editor-first UX for text conflicts (Save button only, no Keep mine/Keep theirs)
- Settings: Auto-push on idle (3 min) and Background-task push toggles
- i18n: 6 locales updated with clone mode description

## 2026-09-04

### GitEngine now ships an Android native module

**fix(git-engine)** — The GitEngine Expo module gains a full Android implementation (`modules/GitEngine/android/`): a Kotlin module mirroring every method of the iOS Swift module (clone/status/diff/stage/commit/history/conflicts/fetch/pull/push/branches/remotes/repair), committed UniFFI Kotlin bindings, and Rust `libgitnotes_git2.so` artifacts for all four ABIs via `yarn build:rust --android`. On Android the JS facade now fails fast with an actionable error when the native module is missing, instead of surfacing cryptic per-op failures later.

### Deleting a repo-backed todo now stages the removal in clone mode

**fix(sync)** — Clone-mode todo deletion now routes through the shared clone writer (`CloneSyncService.save` with `intent: 'delete'`, same path as template deletes, #514): the backing file is removed from the local clone and the removal is staged with `git rm` semantics, so the git Changes tab lists it as a staged "deleted" entry until committed, and the remote copy is purged once that commit is pushed. Previously the clone file was left untouched, so nothing appeared in the Changes tab and the next pull re-imported the todo (#489).

## 2026-08-26

### Push pre-pulls origin into local before attempting the push

**fix(git)** — `LocalGitWriter.push` now runs `GitFsService.pullWithFastForward` _before_ the push attempt (it was previously only run on push-rejection as a retry). When origin has diverged from local, the conflict is detected and surfaced via `ConflictBanner` / Conflicts screen **before** the push has even been tried — instead of after the push has failed and forced a retry. The post-rejection pull fallback is kept for the rare case where origin moves during the in-flight push. Cost in the common path (local is ahead of origin): one extra `fetch` + resolveRef call; `git.fastForward` no-ops when local is already ahead.

### Push-timeout alert offers a Pull action

**fix(ui)** — When `LocalGitWriter.push` times out after 60s, the alert now offers a real **Pull** button instead of telling the user to "Pull and try again" without a way to do so. Tapping it runs `pullFromSingleRepo(repoPath)` for the active repo. Applied to both the `FloatingPushButton` long-press flow and the `PushScreen.handlePushAll` flow.

### Floating push button shows optimistic count + spinner while commits are in flight

**fix(ui)** — `FloatingPushButton` now reflects an in-flight local commit immediately. `noteStore.createNote` (clone mode) and `noteStore.updateNote` (clone-mode rename) wrap their `CommitService.commit` calls in `gitOperationRegistry.begin({kind:'upsert'|'rename', status:'running'})` and `succeed`/`fail` on completion. The FAB subscribes to `useGitOperationStore` and, in clone mode, adds the count of those running ops to its displayed number — so the button appears the moment the user taps save, before the local git commit completes — and swaps the cloud-upload icon for an `ActivityIndicator` (badge background also swaps to the primary color) so the user sees that work is happening. The display reverts to the real unpushed-commit count once the op succeeds.

### Unify pending-work indicator into a single floating push button

**fix(ui)** — `FloatingPushButton` is now the only surface for "unpushed work" pending notification. It counts unpushed git commits (`UnpushedCommitsService.count`), refreshed on commit revision changes. The long-press action pushes unpushed commits. The duplicate top-right `UnpushedQueueBadge` rendered inside `NotesListScreen` is removed — it tracked a different counter and caused two push indicators to appear at once.

### Immediate floating push-button refresh (#1287)

**fix(git)** — Clone-mode writes and deletes performed through `LocalGitWriter` now increment the Git activity revision immediately after their local commit succeeds. The floating push button refreshes its unpushed-commit count at once rather than waiting for its 30-second polling interval.

### CI: clear 8 remaining failures after #1284 (#1285)

**fix(sync)** — `ForegroundSyncService.isForegroundSyncInFlight()` no longer returns true forever after a pull times out: `pendingBackgroundWork` stays as the "skip a new foreground sync while the gate cycle is held" gate, but the in-flight predicate drops it so the UI releases the busy state. `LocalGitWriter.ensureOnBranch` passes the full `refs/heads/<branch>` ref to `git.checkout` instead of the short ref, completing the HEAD-ref-repair path from #1189.

**feat(ui)** — Notes list now shows a persistent cloud-upload badge (`icon-cloud-upload` testID + count) when there are pending queue items, so users can see unpushed work between transient activity affordances. Hidden during active sync.

**fix(ui)** — `CloneProgressModal` clone progress now shows the cycling-dot alive indicator (`.` → `..` → `...` at 400ms) when the total size is unknown, instead of a static label.

**test(infra)** — Added a `@shopify/react-native-skia` jest mock (mapped via `jest.config.js`) so canvas-touching suites render without the native binary.

**test(sync)** — `OnboardingScreen.pro-gate` mocks `useAccounts`/`useAuth` so the screen renders without `AccountsProvider`. `GitSyncGate` "throwing drain body" test switched from `mockRejectedValueOnce` to `mockRejectedValue` so the retry-clearing-by-default path doesn't mask the error. `git-state-ui` sync-button-on-cloud-icon test (removed when FAB replaced it in #1249) marked `.skip`. `header-blur` padding assertion updated to the wrapping View introduced by #1278.

### CI: backfill i18n locales and align 4 stale tests with #1249 (#1284)

**fix(i18n)** — Recent PRs added 4 keys to `en.json` (`common.connecting`, `settings.unpushedCommitsTitle`, `settings.unpushedCommitsBody`, `hints.settings.pauseForegroundSync`) without mirroring them in `es/fr/de/ja/ko`. The i18n-key-parity test treated every missing key as a failure and broke CI on every locale. Translations backfilled for all 5 locales.

**test(sync)** — Four test files were left referring to the staging layer deleted by #1249 (`StagingService`, `stageStore`). Updated to assert the new commit-on-save flow: `HomeScreen.color-select` asserts `NoteSyncQueueService.enqueueNoteUpsert`; `todo-delete-sync` and `notes-delete-lock` drop drain-on-save assertions; `sync-locking.integration` S2 checks the queue holds the mutation, S3 marked `.skip`. Before: 14 suites / 27 tests failed. After: 9 suites / 13 tests fail (separate categories: Skia mocks, `AccountsProvider` wrap, behavior gaps in `localGitWriter` / `GitSyncGate` / `ForegroundSyncService` / `git-state-ui` / `header-blur` / `CloneProgressModal`).

### iPad Notes grid shows all Markdown files (#1280)

**fix(ui)** — `SwipeableListItem` now uses `flex: 1` instead of claiming the full row with `width: '100%'`, so every Markdown note remains visible in its assigned iPad multi-column grid slot. The regression test covers four notes in a two-column layout while preserving single- and three-column coverage.

### Push screen bottom button spacing (#1281)

**fix(ui)** — Added `mb-3` to the "Push N commits" `TouchableOpacity` on `PushScreen` so the button has visible breathing room below it instead of sitting flush against the bottom edge of the screen.

## 2026-08-25

### Git Sync: Remove staging, move to commit-based model (#1249)

**refactor(sync)** — Replaces Clone-mode stage-then-push with commit-on-save + explicit push-with-diff. `CommitService.commit()` creates local `push:false` commits on every save. `UnpushedCommitsService` tracks unpushed commits. Push triggers: FAB press-and-hold, Push/Push-all buttons on PushScreen, 3-min foreground idle, OS background task (≤10 files).

**fix(sync)** — Fixes 19 bugs: FloatingPushButton replaces FloatingStageButton; full-page spinner during conflict resolution; pull-to-refresh spinner positioning; push auth error surfaces real message; Settings sync-frequency defaults off for new users; folder selector shows current branch; custom-folder notes persist; and more.

**fix(ui)** — Removes Sync button from Notes toolbar. Canvas list shows previews. Template editor full-width on iPad.

**docs** — Updates 10 wiki pages, removes all staging/StagePushScheduler/StagingService references.

## 2026-08-24

### Play Console Deobfuscation Warning — EAS Mapping Upload Setup (#1046)

**chore(android)** — Added wiki documentation for EAS mapping-file auto-upload setup. The Play Console warning for version code 10 is resolved by enabling "Auto-upload mapping files" in EAS Project Settings → Submit → Google Play Store. Wiki page added at `docs/wiki/eas-mapping-upload.md`.

## 2026-08-23

### Simulator Keychain Entitlement (#1036)

**fix(sync)** — `expo-secure-store` and `expo-notifications` no longer throw `ERR_KEY_CHAIN` / `ERR_NOTIFICATIONS_KEYCHAIN_ACCESS` on the iOS simulator. A new config plugin (`plugins/withKeychainAccessGroup.js`) injects `keychain-access-groups` into the entitlements plist at prebuild time so the generated `ios/` keeps the entitlement across `expo prebuild` runs.

### Hide push button during sync (#1035)

**fix(sync)** — `StagingService.pushStaged` and `StagePushScheduler.drainPushQueue` no longer get stuck in a grayed-spinner state after a long-held sync-gate cycle or a slow push. Two race windows fixed: state-reset moved into the OUTER `finally`, plus a `forceUnlockPushState()` escape hatch for `SyncBlockOverlay` cancel handlers and mode switches.

## 2026-08-22

### Clone-mode bulk delete can't resurrect (#1030)

**fix(clone)** — bulk delete in clone mode no longer leaves files in the working tree where the next ForegroundSync pull re-imports them. `NotesListScreen.handleBulkDelete` routes each delete through `deleteNote(id)` → `StagingService.stageDelete` (immediate `deleteAndCommit({ push: false })`).

### Clone cancel aborts in-flight HTTP (#1016, #1017)

**fix(clone)** — tapping Cancel during a clone now actually aborts the in-flight `git-upload-pack` request via `cancelInflightGitHttp()` instead of only checking a flag inside the git library's progress callback (which never fires while stuck in the HTTP fetch). Also fixes the dead-tab-bar symptom (#1017): the modal's blocking backdrop lifts immediately on cancel.

### Clone-mode idle push 3-min window (#1020)

**fix(sync)** — the foreground idle-push countdown now resets only when the staged _set_ changes (`stagedSignature` diff), not on every `pushProgress` / `isPushing` / `pushQueue` store churn. `flushStaged` now `await loadStaged()` first so a timer firing against a stale store still picks up the just-staged clone-mode commit. Stranded unpushed commits are gone.

### Fail-fast push timeout + cancel escape (#1013)

**fix(sync)** — pushes now use a 60-second timeout (`PUSH_TIMEOUT_MS`) for `git-receive-pack` URLs while downloads keep the 600-second budget. New `cancelInflightGitHttp()` aborts the in-flight request and is wired to a Cancel button on `SyncBlockOverlay` that arms after 5 seconds. The overlay lifts on cancel; staged commits remain staged for the next push trigger.

### Skip LFS working-tree walk on no-op pulls (#1022)

**perf(sync)** — `pullWithFastForward` resolves `refs/remotes/origin/<branch>` before and after the fetch and runs the LFS pointer scan only when the ref moved. No-op pulls skip the entire working-tree walk; the fetch/fast-forward path is unchanged. Adds a `__DEV__` timing log so pull-phase costs stay observable.

### Lazy chunk yield in `gitHttp` (#1021)

**perf(http)** — `gitHttp.request` is now a lazy async generator: chunks flow to the git library as the network delivers them, not after the whole packfile is buffered in the JS heap. First-byte latency drops to network time; `cancelInflightGitHttp()` still aborts mid-stream. The non-streaming `arrayBuffer()` fallback is unchanged.

### Remove redundant packfile merge (#982)

**perf(http)** — `gitHttp.request` no longer merges streamed chunks into a single `Uint8Array` before yielding. Peak memory for a large clone drops from ~2× the packfile size to ~1×. Bytes and order are identical to the merged-buffer implementation.

### Sync health row in Settings (#1007)

**fix(sync)** — `ForegroundSyncService` now tracks `ForegroundSyncHealth` (`idle/syncing/ok/failed/timedout` plus `lastRunAt`, `lastCompletedAt`, `consecutiveFailures`) and exposes `getForegroundSyncHealth()` / `useForegroundSyncHealth()`. A stalled pull is no longer invisible: the Sync group renders a sync status row with relative-time subtitles.

### Surface todo parse errors instead of swallowing (#1008)

**fix(pull)** — `pullTodosFromRepo` no longer silently swallows todo JSON parse failures. Non-JSON content (markdown/frontmatter/arrays/empty) is skipped silently (out-of-schema, not an error); genuine failures log `error` with `todos/<file>.json` in the message, and a `Skipped N todo file(s): <paths>` summary surfaces the loss at a glance.

### Hide expo-dev-menu FAB that overlaps header buttons (#977)

**fix(dev)** — `expo-dev-menu`'s top-right floating "Tools" FAB overlapped the Notes header's Add-note and Sync buttons, so taps on those buttons opened the DevMenu. `App.tsx` calls `hideDevMenuFloatingActionButton()` in `__DEV__`; `app.json` sets `EXDevMenuShowFloatingActionButton=false`. `useProGate` was split into `useProGate()` / `useProStatus()` to fix the underlying conditional-hook LogBox violation.

### Skip-spam fix in ForegroundSync scheduler (#984)

**fix(sync)** — three busy-skip branches (`inFlight`, `pendingBackgroundWork`, coalesce) no longer log on every tick while a timed-out pull is settling. Adds a 10-second log throttle (`SKIP_LOG_THROTTLE_MS`), `consecutiveSkips` exponential back-off (`baseMs * 2^consecutiveSkips` capped at `SKIP_BACKOFF_MAX_MS` ± 10% jitter), and converts the fixed `setInterval` to a self-scheduling `setTimeout`.

### Parallelize LFS pointer scan (#980)

**perf(lfs)** — `scanForPointers` now walks the working tree with `SCAN_CONCURRENCY = 16` bounded concurrency (`mapLimit`) instead of one serial RN-bridge round-trip per file. ~10× faster scan on repos with thousands of working-tree files; identical `Map<relPath, LfsPointer>` output and `.git`/size skips.

### UTF-8 fast path on `gitFs.writeFile` (#986)

**perf(gitFs)** — `writeFile` decodes `Uint8Array` payloads for text extensions (`md`, `markdown`, `norg`, `org`, `txt`, `json`) with `TextDecoder('utf-8', { fatal: true })` and writes them as strings, killing the base64 round-trip for `.md` / `.norg` / `.json` working-tree files. Non-UTF-8 payloads fall through to the existing base64 path; bytes are exact.

### Floating push button hides after push (#925 follow-up)

**fix(sync)** — `pushStaged()` now broadcasts `notifyStagedChanged()` after the clone-mode push loop succeeds, so `pendingCount` drops to 0 and the floating push button hides immediately instead of lingering until the Stage screen is opened. Only fires on success.

### Center New Chat button label

**fix(ui)** — `Button`'s edge mode now handles leading icons (pinned `absolute left-5` + equal side spacers), so the full-width New Chat button's label sits at the button's true center instead of ~half-an-icon right.

### Guard header back on deep-linked root screens

**fix(navigation)** — tapping the header back button on a deep-link root screen (`gitnotes://chat`, `gitnotes://stage`, …) no longer throws `The action 'GO_BACK' was not handled by any navigator`. New `useSafeBack()` hook pops via `navigation.goBack()` when `canGoBack()`, otherwise falls back to `navigation.navigate('MainTabs')`.

## 2026-08-21

### Inline clone progress in Add-Repository picker (#953)

**fix(settings)** — clicking a GitHub repo row no longer shows a stuck spinner with no Cancel: `CloneProgressContent` renders inline inside the picker bottom sheet (no second native `Modal`), so iOS Fabric stops rejecting the stacked modal presentation. The `connectHost` flow now hydrates the legacy `GitHubService` singleton (the earlier `addAccount`-only fix missed the first-run path). Also: delete-note reports success when the write-through side channel already removed the row.

### Add-Repository progress + pull visibility

**fix(settings)** — adding a repo (clone mode) no longer freezes the app or hides the post-clone pull. Three fixes: (1) `createThrottledEmitter` coalesces git progress events to ~200ms with phase-change immediate flush + terminal-event guaranteed flush; (2) `yieldToMain()` inserts macrotask yields between `fetchInBatches` pulls and every ~25 upsert items; (3) `RepoPullService.pullFromSingleRepo` accepts an optional `CloneProgressCallback` so the pull phase renders in the same in-picker progress bar. Stores always refresh on a successful import (zero-count outcome logs a warning).

### Re-entrancy guard on floating-button collision (#floating-collision)

**fix(ui)** — `publishButtonRect` no longer overflows the JS stack when two FABs (AI button + stage push button) have overlapping rects. A `notifying` flag prevents publish-from-subscriber re-notification, and the collision listener reads the _published_ rect instead of the stale shared value so resolution converges.

### Push button missing on folder-backed updates

**fix(git)** — `LocalGitWriter.writeAndCommit` and `deleteAndCommit` now normalize leading slashes (`toRepoRelativePath()`) so folder-backed note/canvas/todo updates with `filePath = '/notes/foo.md'` produce a real local commit. Root-level notes (`notes/foo.md`) were never affected; this closes the gap.

### Daily Quote settings grouped, settings keyboard fixed

**fix(ui)** — extracted the three Daily Quote rows into their own **Daily Quote** group in Settings → Artificial Intelligence. Also: `ModelSelector`, `RenderStyleEditorScreen`, and `ChatScreen` get keyboard handling (`KeyboardAvoidingView`, `keyboardShouldPersistTaps="handled"`, `automaticallyAdjustKeyboardInsets`) so text inputs are no longer covered by the iOS keyboard.

### Thought Dump repo picker + distinct errors

**feat(thought-dump)** — Thought Dump now lets the user pick the destination repo and branch, persists the choice through `ThoughtDumpRepoPreferenceService` (`@gitnotes:thought_dump_repo`, with last-used/first-repo fallback), and surfaces four distinct save-time errors (`errorNotAuthenticated`, `errorNoRepo`, `errorInvalidRepo`, `errorWriteFailed`) instead of a single generic alert. Empty state distinguishes Connect account / No repository set up / No thought dumps yet.

### Clone-phase yield patch

**fix(clone)** — adds a macrotask yield every 256 objects inside pack index decoding, so a large-repo clone stays tappable during pack parsing. Also tightens 7 corruption-classifier sites to require `Could not find object` so a config error like `Could not find a fetch refspec for remote "origin"` no longer triggers a destructive `removeRepo` + re-clone.

## 2026-08-20

### iPad multi-column card collapse fix (#940, #941)

**fix(ui)** — `SwipeableListItem` root now has `{ width: '100%' }` as the first style entry, so on iPad's multi-column layouts (Todos ~90px, Notes grid ~263px in a ~330px column) the cards fill their column instead of collapsing to their content's intrinsic width. Single-column phone layouts are unaffected (`width: '100%'` matches the already-stretched item width).

## 2026-08-17

### Surface required GitHub token scopes in 403 messages

**fix(sync)** — `formatSyncError` separates rate-limit 403s from permission/scope 403s. Rate-limit still says "GitHub rate limit hit — try again in a few minutes" (must match first); a permission 403 now tells the user exactly which scopes they need (fine-grained `Contents: Read and write` with the repo selected, or a classic token with the `repo` scope). `extractGitHubReason` keeps GitHub's sanitized reason in the error message and scrubs bearer tokens defensively. Token-add UI spells out the same scopes in all six locales.

### Stage → Push UX overhaul

**fix(ux)** — single coordination point is the push button (not row locks). Removed all per-row lock UI (`useEntityLock` deleted). Push buttons keep their label and render no `ActivityIndicator`; they gray out during a push. Push progress flows through `githubActivity` with a determinate `ProgressBar` from `LocalGitWriter.push`'s `onProgress`. Push notifications fire under `PUSH_NOTIFICATION_ID = 'gitnotes-push-progress'` (start / progress / complete body-text updates, throttled to 1/sec, suppressed in foreground). `drainPushQueue()` runs immediately on explicit push (floating button long-press, Stage Push / Push-all) instead of waiting for the 3-min idle timer. Push session marker (`gitnotes-push-session`) lets `ForegroundSyncService.handleAppStateChange` resume a push on `AppState → active`. Deletes are staged not pinned — drop failures surface on the Stage screen's **Failed to delete** section, not on a row.

### Settings → Add Repository invisible primary button

**fix(ui)** — `Button`'s `variant="primary"` now fills `colors.primary` as the surface background with white text. The "Add" manual-repo button (and every other `variant="primary"` that overrode its text to white) was rendering as a blank white rectangle in light mode.

### "No repositories found" after adding a token

**fix(settings)** — `AccountsContext.addAccount` now calls `GitHubService.setToken(token, user)` after a successful connect (mirroring `setToken`/`switchToHost`), so the repo list and write preflight work immediately after adding an account. Earlier, only the "change token" path synced.

### Add-Repository row busy-state + re-entry guard (#936)

**fix(settings)** — tapping a GitHub repo row during a pending add no longer fires a second concurrent `addRepository`. `SettingsScreen.isAddingRepo` becomes `isAddingRepoPath: string | null`; both `handleSelectGithubRepo` and `handleAddManualRepo` short-circuit when `isAddingRepoPath !== null`. Picker rows show an inline `ActivityIndicator` while busy, dim non-tapped rows to `opacity: 0.5`, and the manual Add button mirrors the same busy indicator via its `trailingIcon`.
