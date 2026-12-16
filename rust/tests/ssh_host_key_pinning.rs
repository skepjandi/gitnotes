//! End-to-end SSH host-key pinning against a real, throwaway `sshd`.
//!
//! Each test starts an unprivileged `sshd` on a loopback port (authenticating
//! the current user with a generated ed25519 key) in front of a bare repo, then
//! drives the engine's clone/fetch/probe paths. Tests skip themselves (with a
//! message on stderr) when `sshd`, `ssh-keygen` or `git` are unavailable.

use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

use gitnotes_git2::api::types::CredentialSource;
use gitnotes_git2::engine::error::EngineError;
use gitnotes_git2::engine::hostkey::{self, HostKeyFailure};
use gitnotes_git2::engine::keys::generate_ed25519_key;
use gitnotes_git2::engine::ops_remote::{clone_repo, fetch_repo};
use uuid::Uuid;

fn tool(name: &str, extra_dirs: &[&str]) -> Option<PathBuf> {
    let path_dirs = std::env::var_os("PATH")
        .map(|paths| std::env::split_paths(&paths).collect::<Vec<_>>())
        .unwrap_or_default();
    path_dirs
        .into_iter()
        .chain(extra_dirs.iter().map(PathBuf::from))
        .map(|dir| dir.join(name))
        .find(|candidate| candidate.is_file())
}

fn run(program: &Path, args: &[&str], cwd: &Path) {
    let output = Command::new(program)
        .args(args)
        .current_dir(cwd)
        .output()
        .unwrap_or_else(|e| panic!("spawn {}: {e}", program.display()));
    assert!(
        output.status.success(),
        "{} {:?} failed: {}",
        program.display(),
        args,
        String::from_utf8_lossy(&output.stderr)
    );
}

struct Fixture {
    root: PathBuf,
    sshd: Child,
    user: String,
    port: u16,
    host_key_fingerprint: String,
    client_private_key: String,
    client_public_key: String,
}

impl Fixture {
    fn start() -> Option<Fixture> {
        let sshd = tool("sshd", &["/usr/sbin", "/usr/local/sbin"]);
        let keygen = tool("ssh-keygen", &["/usr/bin"]);
        let git = tool("git", &["/usr/bin"]);
        let (Some(sshd), Some(keygen), Some(git)) = (sshd, keygen, git) else {
            eprintln!("skipping: sshd, ssh-keygen and git are required");
            return None;
        };

        let root = std::env::temp_dir().join(format!("gitnotes-sshd-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&root).unwrap();

        let user = String::from_utf8(
            Command::new("id")
                .arg("-un")
                .output()
                .expect("id -un")
                .stdout,
        )
        .unwrap()
        .trim()
        .to_string();

        let host_key = root.join("host_ed25519");
        run(
            &keygen,
            &[
                "-q",
                "-t",
                "ed25519",
                "-N",
                "",
                "-f",
                host_key.to_str().unwrap(),
            ],
            &root,
        );
        let listing = Command::new(&keygen)
            .args(["-l", "-f", host_key.with_extension("pub").to_str().unwrap()])
            .output()
            .expect("ssh-keygen -l");
        let host_key_fingerprint = String::from_utf8(listing.stdout)
            .unwrap()
            .split_whitespace()
            .nth(1)
            .expect("fingerprint column")
            .to_string();

        let (client_private_key, client_public_key) = generate_ed25519_key(None).unwrap();
        let authorized_keys = root.join("authorized_keys");
        std::fs::write(&authorized_keys, &client_public_key).unwrap();

        let source = root.join("source");
        std::fs::create_dir_all(&source).unwrap();
        run(&git, &["init", "-q", "-b", "main"], &source);
        std::fs::write(source.join("README.md"), "hello over ssh\n").unwrap();
        run(&git, &["add", "."], &source);
        run(
            &git,
            &[
                "-c",
                "user.name=t",
                "-c",
                "user.email=t@example.com",
                "commit",
                "-q",
                "-m",
                "init",
            ],
            &source,
        );
        run(
            &git,
            &["clone", "-q", "--bare", "source", "repo.git"],
            &root,
        );

        let port = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap()
            .port();
        let config = root.join("sshd_config");
        std::fs::write(
            &config,
            format!(
                "Port {port}\nListenAddress 127.0.0.1\nHostKey {}\nAuthorizedKeysFile {}\n\
                 PidFile {}\nUsePAM no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\n\
                 PubkeyAuthentication yes\nStrictModes no\nLogLevel ERROR\n",
                host_key.display(),
                authorized_keys.display(),
                root.join("sshd.pid").display(),
            ),
        )
        .unwrap();

        let child = Command::new(&sshd)
            .args(["-D", "-e", "-f", config.to_str().unwrap()])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .expect("spawn sshd");

        let mut fixture = Fixture {
            root,
            sshd: child,
            user,
            port,
            host_key_fingerprint,
            client_private_key,
            client_public_key,
        };
        let deadline = Instant::now() + Duration::from_secs(10);
        while TcpStream::connect(("127.0.0.1", port)).is_err() {
            if Instant::now() > deadline || fixture.sshd.try_wait().unwrap().is_some() {
                eprintln!("skipping: sshd did not start (insufficient privileges?)");
                return None;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        Some(fixture)
    }

    fn url(&self) -> String {
        format!(
            "ssh://{}@127.0.0.1:{}{}",
            self.user,
            self.port,
            self.root.join("repo.git").display()
        )
    }

    fn credential(&self, pin: Option<&str>) -> CredentialSource {
        CredentialSource::SshKey {
            username: self.user.clone(),
            private_key: self.client_private_key.clone(),
            public_key: Some(self.client_public_key.clone()),
            passphrase: None,
            host_key_sha256: pin.map(str::to_string),
        }
    }

    fn destination(&self, name: &str) -> PathBuf {
        self.root.join(name)
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = self.sshd.kill();
        let _ = self.sshd.wait();
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

fn clone_with(fixture: &Fixture, name: &str, pin: Option<&str>) -> Result<PathBuf, EngineError> {
    let dest = fixture.destination(name);
    clone_repo(
        &fixture.url(),
        &dest,
        Some(&fixture.credential(pin)),
        |_| {},
    )
    .map(|()| dest)
    .map_err(hostkey::refine)
}

#[test]
fn probe_reports_the_server_fingerprint_without_authenticating() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    let info = hostkey::probe(&fixture.url()).expect("probe");
    assert_eq!(info.host, "127.0.0.1");
    assert_eq!(info.key_type, "ssh-ed25519");
    assert_eq!(info.fingerprint, fixture.host_key_fingerprint);
}

#[test]
fn probe_of_an_unreachable_host_is_an_error_not_a_fingerprint() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    let dead_port = TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let url = format!("ssh://{}@127.0.0.1:{dead_port}/nowhere.git", fixture.user);
    assert!(hostkey::probe(&url).is_err());
}

#[test]
fn clone_without_a_pin_is_refused_and_reports_the_fingerprint() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    match clone_with(&fixture, "unpinned", None) {
        Err(EngineError::HostKey(HostKeyFailure::Unknown {
            host,
            key_type,
            fingerprint,
        })) => {
            assert_eq!(host, "127.0.0.1");
            assert_eq!(key_type, "ssh-ed25519");
            assert_eq!(fingerprint, fixture.host_key_fingerprint);
        }
        other => panic!("expected Unknown host key failure, got {other:?}"),
    }
    assert!(!fixture.destination("unpinned").join("README.md").exists());
}

#[test]
fn clone_with_the_matching_pin_succeeds() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    let dest = clone_with(&fixture, "pinned", Some(&fixture.host_key_fingerprint))
        .expect("clone with correct pin");
    assert_eq!(
        std::fs::read_to_string(dest.join("README.md")).unwrap(),
        "hello over ssh\n"
    );
}

#[test]
fn clone_with_a_stale_pin_reports_changed_with_both_fingerprints() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    let stale = "SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
    match clone_with(&fixture, "stale", Some(stale)) {
        Err(EngineError::HostKey(HostKeyFailure::Changed {
            fingerprint,
            expected,
            ..
        })) => {
            assert_eq!(fingerprint, fixture.host_key_fingerprint);
            assert_eq!(expected, stale);
        }
        other => panic!("expected Changed host key failure, got {other:?}"),
    }
}

#[test]
fn fetch_enforces_the_pin_too() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    let dest =
        clone_with(&fixture, "fetchable", Some(&fixture.host_key_fingerprint)).expect("clone");

    fetch_repo(
        &dest,
        "origin",
        Some(&fixture.credential(Some(&fixture.host_key_fingerprint))),
        |_| {},
    )
    .expect("fetch with pin");

    let stale = "SHA256:BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
    let err = fetch_repo(
        &dest,
        "origin",
        Some(&fixture.credential(Some(stale))),
        |_| {},
    )
    .map_err(hostkey::refine)
    .unwrap_err();
    assert!(
        matches!(err, EngineError::HostKey(HostKeyFailure::Changed { .. })),
        "{err:?}"
    );

    let err = fetch_repo(&dest, "origin", Some(&fixture.credential(None)), |_| {})
        .map_err(hostkey::refine)
        .unwrap_err();
    assert!(
        matches!(err, EngineError::HostKey(HostKeyFailure::Unknown { .. })),
        "{err:?}"
    );
}

#[test]
fn authentication_failure_with_a_valid_pin_is_not_reported_as_a_host_key_problem() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    let (other_key, other_public) = generate_ed25519_key(None).unwrap();
    let credential = CredentialSource::SshKey {
        username: fixture.user.clone(),
        private_key: other_key,
        public_key: Some(other_public),
        passphrase: None,
        host_key_sha256: Some(fixture.host_key_fingerprint.clone()),
    };
    let dest = fixture.destination("wrong-key");
    let err = clone_repo(&fixture.url(), &dest, Some(&credential), |_| {})
        .map_err(hostkey::refine)
        .unwrap_err();
    assert!(matches!(err, EngineError::Git(_)), "{err:?}");
}

#[test]
fn a_swallowed_host_key_failure_does_not_taint_the_next_operation() {
    let Some(fixture) = Fixture::start() else {
        return;
    };
    // Refused by the callback, but the error is never refined (simulating a
    // caller that retried internally): the failure stays pending on this thread.
    let dest = fixture.destination("first");
    assert!(clone_repo(
        &fixture.url(),
        &dest,
        Some(&fixture.credential(None)),
        |_| {}
    )
    .is_err());

    let (other_key, other_public) = generate_ed25519_key(None).unwrap();
    let credential = CredentialSource::SshKey {
        username: fixture.user.clone(),
        private_key: other_key,
        public_key: Some(other_public),
        passphrase: None,
        host_key_sha256: Some(fixture.host_key_fingerprint.clone()),
    };
    let err = clone_repo(
        &fixture.url(),
        &fixture.destination("second"),
        Some(&credential),
        |_| {},
    )
    .map_err(hostkey::refine)
    .unwrap_err();
    assert!(
        matches!(err, EngineError::Git(_)),
        "stale host-key failure leaked into an auth failure: {err:?}"
    );
}
