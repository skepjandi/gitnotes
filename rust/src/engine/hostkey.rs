//! SSH host-key verification and pinning.
//!
//! libgit2 refuses an SSH connection whose host key is not listed in
//! `~/.ssh/known_hosts` unless a `certificate_check` callback accepts it.
//! Mobile devices have no `known_hosts`, so every SSH remote needs this
//! callback. The engine pins the server's SHA-256 host-key fingerprint
//! (trust-on-first-use, decided by the host app):
//!
//! - no pin supplied: refuse and report the presented fingerprint
//!   (`HostKeyFailure::Unknown`) so the host app can ask the user to trust it;
//! - pin matches: accept;
//! - pin differs: refuse and report both fingerprints
//!   (`HostKeyFailure::Changed`).
//!
//! The callback runs synchronously inside the libgit2 operation and libgit2
//! overwrites the callback's error message afterwards, so the failure detail is
//! stashed in a thread-local and recovered by `take_pending` when the failed
//! operation is converted into a bridge error (same thread).

use std::cell::RefCell;
use std::fmt;

use base64::Engine as _;
use git2::cert::Cert;
use git2::{CertificateCheckStatus, Direction, ErrorClass, Remote, RemoteCallbacks};

use crate::api::types::HostKeyInfo;
use crate::engine::error::{EngineError, Result};

/// Stable prefix of the text form of a host-key failure. The JS layer parses
/// this out of the error message, which is the only thing the native Expo
/// modules forward across the bridge.
pub const MARKER: &str = "GITNOTES_SSH_HOSTKEY";

/// Why a host key was refused.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum HostKeyFailure {
    /// No pin was configured for this server.
    Unknown {
        host: String,
        key_type: String,
        fingerprint: String,
    },
    /// The server presented a key that differs from the pinned one.
    Changed {
        host: String,
        key_type: String,
        fingerprint: String,
        expected: String,
    },
}

impl fmt::Display for HostKeyFailure {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            HostKeyFailure::Unknown {
                host,
                key_type,
                fingerprint,
            } => write!(
                f,
                "{MARKER} unknown host={host} type={key_type} fingerprint={fingerprint}"
            ),
            HostKeyFailure::Changed {
                host,
                key_type,
                fingerprint,
                expected,
            } => write!(
                f,
                "{MARKER} changed host={host} type={key_type} fingerprint={fingerprint} expected={expected}"
            ),
        }
    }
}

thread_local! {
    static PENDING: RefCell<Option<HostKeyFailure>> = const { RefCell::new(None) };
}

/// Forget any failure left over from an earlier operation on this thread.
pub fn clear_pending() {
    PENDING.with(|slot| slot.borrow_mut().take());
}

/// Take the failure recorded by the most recent refused host key, if any.
pub fn take_pending() -> Option<HostKeyFailure> {
    PENDING.with(|slot| slot.borrow_mut().take())
}

fn record(failure: HostKeyFailure) {
    PENDING.with(|slot| *slot.borrow_mut() = Some(failure));
}

/// Format a SHA-256 digest the way `ssh-keygen -l` prints it.
pub fn format_fingerprint(sha256: &[u8; 32]) -> String {
    format!(
        "SHA256:{}",
        base64::engine::general_purpose::STANDARD_NO_PAD.encode(sha256)
    )
}

struct Presented {
    host: String,
    key_type: String,
    fingerprint: String,
}

fn presented(cert: &Cert<'_>, host: &str) -> Option<std::result::Result<Presented, git2::Error>> {
    let hostkey = cert.as_hostkey()?;
    let Some(hash) = hostkey.hash_sha256() else {
        return Some(Err(git2::Error::from_str(
            "SSH server did not provide a SHA-256 host key fingerprint",
        )));
    };
    let key_type = hostkey
        .hostkey_type()
        .map(|kind| kind.name())
        .unwrap_or("unknown");
    Some(Ok(Presented {
        host: host.to_string(),
        key_type: key_type.to_string(),
        fingerprint: format_fingerprint(hash),
    }))
}

/// Install the pinning callback on `callbacks`.
///
/// Non-SSH certificates (HTTPS) fall through to libgit2's own verification, so
/// installing this on a mixed set of remotes never weakens TLS checks.
pub fn install(callbacks: &mut RemoteCallbacks<'static>, pinned: Option<String>) {
    let pinned = pinned
        .map(|pin| pin.trim().to_string())
        .filter(|pin| !pin.is_empty());
    callbacks.certificate_check(move |cert, host| {
        let seen = match presented(cert, host) {
            None => return Ok(CertificateCheckStatus::CertificatePassthrough),
            Some(result) => result?,
        };
        match &pinned {
            Some(expected) if *expected == seen.fingerprint => {
                Ok(CertificateCheckStatus::CertificateOk)
            }
            Some(expected) => {
                record(HostKeyFailure::Changed {
                    host: seen.host,
                    key_type: seen.key_type,
                    fingerprint: seen.fingerprint,
                    expected: expected.clone(),
                });
                Err(git2::Error::from_str("SSH host key changed"))
            }
            None => {
                record(HostKeyFailure::Unknown {
                    host: seen.host,
                    key_type: seen.key_type,
                    fingerprint: seen.fingerprint,
                });
                Err(git2::Error::from_str("SSH host key is not trusted yet"))
            }
        }
    });
}

/// Replace an SSH host-key transport failure with the typed failure recorded
/// by the callback. Any other error passes through untouched.
pub fn refine(error: EngineError) -> EngineError {
    match error {
        EngineError::Git(git_error) if git_error.class() == ErrorClass::Ssh => {
            match take_pending() {
                Some(failure) => EngineError::HostKey(failure),
                None => EngineError::Git(git_error),
            }
        }
        other => other,
    }
}

/// Whether `url` is an SSH remote (`ssh://…`, `git+ssh://…` or scp-like
/// `user@host:path`).
pub fn is_ssh_url(url: &str) -> bool {
    let url = url.trim();
    let lower = url.to_ascii_lowercase();
    if lower.starts_with("ssh://") || lower.starts_with("git+ssh://") {
        return true;
    }
    if url.contains("://") {
        return false;
    }
    match (url.find(':'), url.find('/')) {
        (Some(colon), Some(slash)) => colon > 0 && colon < slash,
        (Some(colon), None) => colon > 0,
        _ => false,
    }
}

/// Connect to `url` only far enough to read the server's host key, then abort.
///
/// Never authenticates and never writes to disk; the host-key check happens
/// during the SSH handshake, before any credential is offered.
pub fn probe(url: &str) -> Result<HostKeyInfo> {
    if !is_ssh_url(url) {
        return Err(EngineError::Invalid(format!("not an SSH remote: {url}")));
    }

    let captured: std::sync::Arc<std::sync::Mutex<Option<HostKeyInfo>>> = Default::default();
    let sink = std::sync::Arc::clone(&captured);

    let mut callbacks = RemoteCallbacks::new();
    callbacks.certificate_check(move |cert, host| {
        let seen = match presented(cert, host) {
            None => {
                return Err(git2::Error::from_str(
                    "remote did not present an SSH host key",
                ))
            }
            Some(result) => result?,
        };
        *sink.lock().unwrap() = Some(HostKeyInfo {
            host: seen.host,
            key_type: seen.key_type,
            fingerprint: seen.fingerprint,
        });
        Err(git2::Error::from_str("host key captured"))
    });

    let mut remote = Remote::create_detached(url)?;
    let outcome = remote.connect_auth(Direction::Fetch, Some(callbacks), None);
    drop(outcome);

    let info = captured.lock().unwrap().take();
    info.ok_or_else(|| EngineError::Other(format!("could not read the SSH host key from {url}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fingerprint_matches_ssh_keygen_format() {
        // sha256("") from RFC 6234 test vectors.
        let digest: [u8; 32] = [
            0xe3, 0xb0, 0xc4, 0x42, 0x98, 0xfc, 0x1c, 0x14, 0x9a, 0xfb, 0xf4, 0xc8, 0x99, 0x6f,
            0xb9, 0x24, 0x27, 0xae, 0x41, 0xe4, 0x64, 0x9b, 0x93, 0x4c, 0xa4, 0x95, 0x99, 0x1b,
            0x78, 0x52, 0xb8, 0x55,
        ];
        assert_eq!(
            format_fingerprint(&digest),
            "SHA256:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU"
        );
    }

    #[test]
    fn failure_text_is_machine_parseable() {
        let unknown = HostKeyFailure::Unknown {
            host: "git.example.com".into(),
            key_type: "ssh-ed25519".into(),
            fingerprint: "SHA256:abc".into(),
        };
        assert_eq!(
            unknown.to_string(),
            "GITNOTES_SSH_HOSTKEY unknown host=git.example.com type=ssh-ed25519 fingerprint=SHA256:abc"
        );
        let changed = HostKeyFailure::Changed {
            host: "git.example.com".into(),
            key_type: "ssh-ed25519".into(),
            fingerprint: "SHA256:new".into(),
            expected: "SHA256:old".into(),
        };
        assert_eq!(
            changed.to_string(),
            "GITNOTES_SSH_HOSTKEY changed host=git.example.com type=ssh-ed25519 fingerprint=SHA256:new expected=SHA256:old"
        );
    }

    #[test]
    fn detects_ssh_urls() {
        for url in [
            "ssh://git@host/notes.git",
            "SSH://git@host:2222/notes.git",
            "git+ssh://git@host/notes.git",
            "git@host:notes/vault.git",
            "host:notes.git",
        ] {
            assert!(is_ssh_url(url), "{url} should be ssh");
        }
        for url in [
            "https://host/notes.git",
            "http://host/notes.git",
            "git://host/notes.git",
            "file:///tmp/notes.git",
            "/tmp/notes.git",
            "./notes:v2/repo",
            "",
        ] {
            assert!(!is_ssh_url(url), "{url} should not be ssh");
        }
    }

    #[test]
    fn probe_rejects_non_ssh_urls_without_touching_the_network() {
        let err = probe("https://example.invalid/notes.git").unwrap_err();
        assert!(matches!(err, EngineError::Invalid(_)), "{err:?}");
    }

    #[test]
    fn refine_only_rewrites_ssh_class_errors() {
        clear_pending();
        record(HostKeyFailure::Unknown {
            host: "h".into(),
            key_type: "ssh-ed25519".into(),
            fingerprint: "SHA256:x".into(),
        });
        // Non-SSH error leaves the pending failure alone.
        let http = EngineError::Git(git2::Error::new(
            git2::ErrorCode::GenericError,
            ErrorClass::Http,
            "boom",
        ));
        assert!(matches!(refine(http), EngineError::Git(_)));
        // SSH-class error consumes it.
        let ssh = EngineError::Git(git2::Error::new(
            git2::ErrorCode::GenericError,
            ErrorClass::Ssh,
            "invalid or unknown remote ssh hostkey",
        ));
        assert!(matches!(
            refine(ssh),
            EngineError::HostKey(HostKeyFailure::Unknown { .. })
        ));
        assert!(take_pending().is_none());
    }

    #[test]
    fn refine_keeps_plain_ssh_errors_when_nothing_pending() {
        clear_pending();
        let ssh = EngineError::Git(git2::Error::new(
            git2::ErrorCode::GenericError,
            ErrorClass::Ssh,
            "authentication failed",
        ));
        assert!(matches!(refine(ssh), EngineError::Git(_)));
    }
}
