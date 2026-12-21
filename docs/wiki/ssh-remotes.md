# SSH Remotes (arbitrary hosts)

> Add a repository from any SSH server — a self-hosted Git box, a NAS, a company server — not only GitHub, GitLab, Gitea or Forgejo. Tracks [#1889](https://github.com/skepjandi/gitnotes/issues/1889).

## What it covers

| Capability | Where |
|---|---|
| Add a repo by SSH URL (`git@host:owner/repo.git`, `ssh://user@host:2222/path`) | Settings → Add repository → **Add a repository by SSH URL** (`SshRepoModal`) |
| Import an existing private key (OpenSSH or PEM, optional passphrase) | same modal; validated by the native engine before anything is stored |
| Host-key verification with trust-on-first-use pinning | native engine + `sshTrust.ts` |
| Warn when a server's host key changes | engine refuses; user must explicitly re-trust |

The older per-host key flow (a key *generated* per connected provider, toggled in Settings) is unchanged.

## Self-hosted Gitea / Forgejo behind a proxy or VPN

Two SSH entry points exist and they differ on ports:

| Entry point | Remote URL | Port |
|---|---|---|
| Per-host SSH toggle (Settings → host → SSH), clone via `remoteUrlForHost` (`GitFsService.ts`) | GitHub/GitLab: `git@github.com:owner/repo.git`. Gitea/Forgejo: `ssh://git@<host>[:<sshPort>]/owner/repo.git` | The host's **SSH port**, saved by `AccountStorage.setHostSshPort` (the key modal's *SSH port* field). Empty means 22 |
| Add a repository by SSH URL | the URL as typed | the `:port` in an `ssh://` URL |

Rules that matter when a reverse proxy or VPN (Netbird, Tailscale, Cloudflare Tunnel) is in front of the server:

- The web address you connect with (`https://git.example.com:8443/api/v1`) is **not** the SSH endpoint. `remoteUrlForHost` keeps only its host name; the web port, `/api/v1` and any sub-path prefix are dropped. SSH always uses the separate SSH port setting.
- The proxy must forward that TCP port to the server's SSH service. A web-only proxy leaves the port filtered, and libgit2 waits for the OS connect timeout (about 75 s on iOS and macOS) before reporting `failed to connect to <host>: … timed out`.
- `git@host:2200/owner/repo` is **not** a port. scp-style syntax has no port, so git reads it as port 22 and a path starting `2200/`. `parseSshUrl` rejects it; write `ssh://git@host:2200/owner/repo.git`.
- A token (HTTPS) clone needs no SSH setup. If SSH is switched on for a host, every clone of that host uses SSH; switch it off in Settings to clone over HTTPS.

Unreachable-server failures (`failed to connect to …`, `failed to resolve address …`, connect timeouts) get guidance appended in `RepoImportService` (`connectionHint.ts`: SSH port and proxy/VPN for SSH, VPN/proxy and host URL for HTTPS) and a dedicated message in `formatSyncError`.

## Why host-key pinning is mandatory

libgit2 refuses an SSH connection whose host key is not in `~/.ssh/known_hosts` unless a `certificate_check` callback accepts it. Mobile devices have no `known_hosts`, so an SSH remote cannot connect at all without that callback. The engine therefore installs one on every SSH operation (`rust/src/engine/hostkey.rs`) and pins the server's SHA-256 fingerprint.

| Pin supplied | Server presents | Result |
|---|---|---|
| none | any key | refused, fingerprint reported (`unknown`) |
| fingerprint `F` | key with fingerprint `F` | accepted |
| fingerprint `F` | any other key | refused, both fingerprints reported (`changed`) |

The refusal text is `GITNOTES_SSH_HOSTKEY <unknown|changed> host=<host:port> type=<key type> fingerprint=SHA256:… [expected=SHA256:…]`. The native Expo modules only forward the error message across the bridge, so `parseHostKeyFailure` (`src/services/git/sshRemote.ts`) decodes this marker in JS. Key-import failures use `GITNOTES_SSH_KEY <passphrase_required|passphrase_incorrect|invalid>`.

libgit2 overwrites the callback's own error message, so the engine keeps the failure detail in a thread-local and recovers it when the failed operation is converted into a bridge error.

## Data model

A saved repository for an arbitrary host has `provider: 'ssh'` (`RepoProvider = GitHostProvider | 'ssh'`) and a `remoteUrl`. It has no `hostId`.

| Concept | Storage | Key |
|---|---|---|
| Private key, public key, passphrase, login | `AccountStorage` → SecureStore (`gitnotes_ssh_server_*`) | server key `host:port` |
| Trusted host-key fingerprint (public) | `AccountStorage` → AsyncStorage (`@gitnotes:ssh_known_hosts`) | server key `host:port` |
| Clone directory | `repoPathForSshUrl` → `owner/repo` where `owner` is the host (`host_port` off port 22) and `repo` joins the remote path segments. An owner that would be a valid GitHub account name (a single-label host such as `nas`) gets an `_ssh` suffix | — |

The server key is `host:port`, lower-cased (`sshServerKey`). One key is stored per server and shared by every repo on it; it is deleted with the last repo on that server.

## Add flow

```mermaid
sequenceDiagram
  participant UI as SshRepoModal / SettingsScreen
  participant Store as repoStore.addSshRepository
  participant Eng as GitEngine (JS facade)
  participant Rust as Rust engine
  UI->>Store: url, private key, passphrase
  Store->>Eng: importSshKey
  Eng->>Rust: import_ssh_key (validate, derive public key)
  Store->>Store: setServerSshKey, save repo row
  Store->>Eng: cloneExclusive
  Eng->>Rust: clone (credential + no pin)
  Rust-->>Eng: GITNOTES_SSH_HOSTKEY unknown …
  Eng->>UI: trustHostKey → native alert with fingerprint
  UI-->>Eng: Trust
  Eng->>Eng: pin in AccountStorage, re-register credential with pin
  Eng->>Rust: clone (retry once)
  Store->>Store: read real default branch, initializeForRepo
```

`addSshRepository` validates the URL and key **before** persisting anything. If the clone fails — including a declined host key — it removes the repo row, the half-cloned directory and the new key, and restores the previous key if another repo on that server was using one. A declined key rethrows `SshHostKeyError`; other failures become `Clone failed: …`.

## Operating on an existing repo

`ensureCredentialForOp` (`GitEngine.ts`) resolves the SSH credential from storage on **every** operation via `sshCredentialForRepo` (`sshCredentials.ts`), so pins and keys survive app restarts. Fetch, pull, push and clone all run through `withHostKeyTrust`: on a host-key refusal it settles the trust decision (`trustHostKey`), re-registers the credential with the pin, and retries once. Anything else passes through untouched.

`trustHostKey` (`sshTrust.ts`):
- an `unknown` key whose fingerprint is already pinned is accepted silently;
- a `changed` key **always** prompts, and the destructive "Trust new key" action re-pins;
- concurrent operations on the same server and fingerprint share one prompt;
- a prompt that cannot be shown (app not active) counts as a refusal.

## Authentication gates

Several writers and background syncs were gated on "is a GitHub credential available". An SSH repository authenticates with its stored key, so a user whose only repository is on an SSH server has no GitHub login and would never commit-sync, pull in the background, or import.

| Gate | Behavior with an SSH repo |
|---|---|
| Note, canvas, todo and template writers (per repo) | pass without a GitHub login (`isSshRepository(repoPath)`) |
| Foreground, background and startup pulls, `pullAllFromRepos` (global) | run when any SSH repo exists (`hasSshRepository()`) |
| Template pull | gated on the template repo itself |

Hosted repositories keep their existing gates unchanged.

### Nothing about an SSH repo is sent to GitHub

Many UI paths call `GitHubService` with an `owner/repo`. GitHub account names are alphanumeric with single hyphens, never `.` or `_`, and SSH repositories are stored under a host-derived owner that always breaks that grammar. `GitHubService.request` and `requestPaginated` refuse any `/repos/{owner}/…` URL whose owner is not a valid GitHub account (`assertGitHubRepoRequest`), so an SSH server's name and path can never reach `api.github.com`. Commit dates are not looked up for SSH repos.

## Repositories without a hosting API

An `'ssh'` repository has no REST API behind it. Code that talks to a provider API skips these repos:

| Area | Behavior for `provider === 'ssh'` |
|---|---|
| File tree (`fetchChildren`) | lists the local clone's `HEAD` tree |
| Pull requests / issues (`HostService`) | empty result, no request |
| Folder picker, chat-repo picker (`isHostedRepository`) | excluded |
| Thought dump target | excluded |
| Remove-host cascade (`repoRemovalCascade`) | never removed with a provider's host |
| Telemetry | reported as `other` |
| Settings → repo sync icon | pulls the clone with git instead of listing files through the GitHub Contents API |

## Error messages

`formatSyncError` maps a refused unknown key to "isn't trusted yet … confirm its fingerprint" and a changed key to "host key changed … nothing was synced". Both match before the generic "SSH key not recognized" matcher.

## Engine surface

| Function | Purpose |
|---|---|
| `GitEngine.importSshKey(privateKey, passphrase)` | Parse OpenSSH or PEM (RSA, ECDSA, Ed25519) text; return normalised private key, public key, key type, fingerprint |
| `GitEngine.probeSshHostKey(url)` | Read a server's host key without authenticating |
| `CredentialSource::SshKey { …, host_key_sha256 }` | Pin supplied with every SSH operation |

## Known limits

- One key per server; two repos on one server cannot use different keys.
- Only SSH key authentication; there is no password login.
- There is no Settings screen yet to list or revoke pinned fingerprints. A pin is replaced only by accepting a changed key.
- File mutations by the REST-based services (not used for SSH repos) are unavailable; changes commit locally and push through git.
- Commit and push stay a deliberate action through the Git tab, as for hosted repositories; saving a note writes the file only.

## Verification

- Rust integration tests (`rust/tests/ssh_host_key_pinning.rs`, a throwaway loopback `sshd`; they skip themselves when `sshd`, `ssh-keygen` or `git` are missing) and Jest unit tests.
- Exercised on the iOS Simulator against a loopback `sshd`: key errors (invalid, passphrase required, passphrase incorrect), trust prompt with the correct fingerprint, declined and trusted first contact, clone, notes imported, local commit, push to the server, a server-side commit pulled after restart, a changed host key refused and then re-trusted, a second repo on the same server (RSA PEM key, no new prompt), and removal. Not exercised on Android or a physical device.

## See also

- [Git Engine](./git-engine.md)
- [Sync Architecture](./sync-architecture.md)
- [Services](./services.md)
