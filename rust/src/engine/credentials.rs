//! Credential-callback construction for remote operations.
//!
//! Ported from GitSync `get_default_callbacks` (git_manager.rs:749): HTTPS PAT
//! / OAuth token-as-password via `userpass_plaintext`; SSH keys loaded from
//! memory via `ssh_key_from_memory`. Unlike GitSync, HTTPS certificate
//! checking is left at libgit2's default (verified) rather than bypassed.

use std::collections::HashMap;
use std::sync::{Arc, Mutex, OnceLock};

use git2::{Cred, CredentialType, RemoteCallbacks};

use crate::api::types::CredentialSource;
use crate::engine::{hostkey, keys};

/// Per-repo credential registry, populated from the host app via
/// `set_credential` and consulted by remote ops when no explicit source is
/// given. The JS facade re-seeds it from expo-secure-store on each op.
static REGISTRY: OnceLock<Mutex<HashMap<String, CredentialSource>>> = OnceLock::new();

fn registry() -> &'static Mutex<HashMap<String, CredentialSource>> {
    REGISTRY.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Store the credential the engine should use for `repo_id`'s remotes.
pub fn set_credential(repo_id: &str, source: CredentialSource) {
    registry()
        .lock()
        .expect("credential registry poisoned")
        .insert(repo_id.to_string(), source);
}

/// Look up the registered credential for `repo_id`.
pub fn get_credential(repo_id: &str) -> Option<CredentialSource> {
    registry()
        .lock()
        .expect("credential registry poisoned")
        .get(repo_id)
        .cloned()
}

/// Remove the registered credential for `repo_id`. Returns true when one was
/// present.
pub fn clear_credential(repo_id: &str) -> bool {
    registry()
        .lock()
        .expect("credential registry poisoned")
        .remove(repo_id)
        .is_some()
}

/// Resolve the effective credential for a remote op: an explicit source wins,
/// otherwise the per-repo registry entry (keyed by the op's `repo_id`).
pub fn resolve(
    explicit: Option<&CredentialSource>,
    repo_id: Option<&str>,
) -> Option<CredentialSource> {
    match explicit {
        Some(source) => Some(source.clone()),
        None => repo_id.and_then(get_credential),
    }
}

/// Build remote callbacks that resolve credentials from `source`.
///
/// SSH key sources also install the host-key pin check (`hostkey::install`);
/// a refused key is recovered with `hostkey::refine`.
///
/// `None` / `CredentialSource::None` yields callbacks with no credential hook,
/// letting libgit2 proceed anonymously (public HTTPS clones) or via its own
/// defaults.
pub fn callbacks_from(source: Option<&CredentialSource>) -> RemoteCallbacks<'static> {
    let mut callbacks = RemoteCallbacks::new();
    let Some(source) = source.cloned() else {
        return callbacks;
    };
    if source == CredentialSource::None {
        return callbacks;
    }
    if let CredentialSource::SshKey {
        host_key_sha256, ..
    } = &source
    {
        hostkey::clear_pending();
        hostkey::install(&mut callbacks, host_key_sha256.clone());
    }
    callbacks.credentials(move |_url, username_from_url, allowed| {
        credentials_for(&source, username_from_url, allowed)
    });
    callbacks
}

fn credentials_for(
    source: &CredentialSource,
    username_from_url: Option<&str>,
    allowed: CredentialType,
) -> Result<Cred, git2::Error> {
    match source {
        CredentialSource::None => Err(git2::Error::from_str("no credentials configured")),
        CredentialSource::UserPass { username, password } => {
            Cred::userpass_plaintext(username, password)
        }
        CredentialSource::GitHubOAuth { token } => {
            Cred::userpass_plaintext("x-access-token", token)
        }
        CredentialSource::GitHubAppInstallation { token } => {
            Cred::userpass_plaintext("x-access-token", token)
        }
        CredentialSource::SshKey {
            username,
            private_key,
            public_key,
            passphrase,
            host_key_sha256: _,
        } => {
            if !private_key.contains("-----BEGIN") {
                return Err(git2::Error::from_str(
                    "SSH key is not in PEM format (missing '-----BEGIN' header)",
                ));
            }
            let user = username_from_url.unwrap_or(username.as_str());
            // An `ssh://host/...` URL carries no user, so libssh2 first asks for
            // the username alone; the key is requested on the follow-up call.
            if allowed.contains(CredentialType::USERNAME)
                && !allowed.contains(CredentialType::SSH_KEY)
            {
                return Cred::username(user);
            }
            let private_key = keys::normalize_private_key(private_key);
            Cred::ssh_key_from_memory(
                user,
                public_key.as_deref(),
                &private_key,
                passphrase.as_deref().filter(|value| !value.is_empty()),
            )
        }
        CredentialSource::Default => default_credentials(username_from_url, allowed),
    }
}

/// Let libgit2 try its default credential sources for the allowed type.
fn default_credentials(
    username_from_url: Option<&str>,
    allowed: CredentialType,
) -> Result<Cred, git2::Error> {
    if allowed.contains(CredentialType::USERNAME) {
        Cred::username(username_from_url.unwrap_or("git"))
    } else if allowed.contains(CredentialType::SSH_KEY) {
        Cred::ssh_key_from_agent(username_from_url.unwrap_or("git"))
    } else if allowed.contains(CredentialType::DEFAULT) {
        Cred::default()
    } else {
        Err(git2::Error::from_str("no usable credential source"))
    }
}

/// Capture server-side push ref rejections out of band.
///
/// git2 returns `Ok` from `remote.push` even when the server rejects a ref;
/// the rejection only surfaces through the `push_update_reference` callback.
/// Ported from GitSync (git_manager.rs:2623): the callback stores the first
/// rejected ref/message in an `Arc<Mutex<Option<String>>>` which the caller
/// drains (`.take()`) after the push completes.
pub fn capture_push_rejections(
    callbacks: &mut RemoteCallbacks<'static>,
) -> Arc<Mutex<Option<String>>> {
    let captured: Arc<Mutex<Option<String>>> = Arc::new(Mutex::new(None));
    let clone = Arc::clone(&captured);
    callbacks.push_update_reference(move |refname, status| {
        if let Some(msg) = status {
            let mut guard = clone.lock().unwrap();
            if guard.is_none() {
                *guard = Some(format!("remote rejected {refname}: {msg}"));
            }
        }
        Ok(())
    });
    captured
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn registry_roundtrip_and_clear() {
        set_credential("repo-a", CredentialSource::Default);
        set_credential("repo-b", CredentialSource::None);
        assert_eq!(get_credential("repo-a"), Some(CredentialSource::Default));
        assert_eq!(get_credential("repo-b"), Some(CredentialSource::None));
        assert_eq!(get_credential("repo-c"), None);
        assert!(clear_credential("repo-a"));
        assert!(!clear_credential("repo-a"));
        assert_eq!(get_credential("repo-a"), None);
    }

    #[test]
    fn resolve_prefers_explicit_over_registry() {
        // Unique id so the parallel registry test never clears it mid-run.
        set_credential("resolve-only-a", CredentialSource::Default);
        let explicit = CredentialSource::UserPass {
            username: "u".into(),
            password: "p".into(),
        };
        assert_eq!(
            resolve(Some(&explicit), Some("resolve-only-a")),
            Some(CredentialSource::UserPass {
                username: "u".into(),
                password: "p".into()
            })
        );
        assert_eq!(
            resolve(None, Some("resolve-only-a")),
            Some(CredentialSource::Default)
        );
        assert_eq!(resolve(None, Some("unknown")), None);
    }

    #[test]
    fn github_oauth_credential_variants() {
        let oauth = CredentialSource::GitHubOAuth {
            token: "gho_test_token".into(),
        };
        set_credential("oauth-repo", oauth.clone());
        assert_eq!(
            get_credential("oauth-repo"),
            Some(CredentialSource::GitHubOAuth {
                token: "gho_test_token".into(),
            })
        );
        assert!(clear_credential("oauth-repo"));
        assert_eq!(get_credential("oauth-repo"), None);
    }

    #[test]
    fn github_app_installation_credential_variants() {
        let app = CredentialSource::GitHubAppInstallation {
            token: "ghs_test_token".into(),
        };
        set_credential("app-repo", app.clone());
        assert_eq!(
            get_credential("app-repo"),
            Some(CredentialSource::GitHubAppInstallation {
                token: "ghs_test_token".into(),
            })
        );
        assert!(clear_credential("app-repo"));
        assert_eq!(get_credential("app-repo"), None);
    }

    #[test]
    fn ssh_key_answers_a_username_only_request_with_its_username() {
        let source = CredentialSource::SshKey {
            username: "git".into(),
            private_key:
                "-----BEGIN OPENSSH PRIVATE KEY-----\nx\n-----END OPENSSH PRIVATE KEY-----".into(),
            public_key: None,
            passphrase: None,
            host_key_sha256: None,
        };
        let cred = credentials_for(&source, None, CredentialType::USERNAME).unwrap();
        assert_eq!(cred.credtype(), CredentialType::USERNAME.bits());
        let from_url = credentials_for(&source, Some("alice"), CredentialType::USERNAME).unwrap();
        assert_eq!(from_url.credtype(), CredentialType::USERNAME.bits());
        let key = credentials_for(
            &source,
            Some("git"),
            CredentialType::SSH_KEY | CredentialType::USERNAME,
        )
        .unwrap();
        assert_eq!(key.credtype(), CredentialType::SSH_MEMORY.bits());
    }
}
