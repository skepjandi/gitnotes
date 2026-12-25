//! Switching branch and integrating a diverged remote must never lose local
//! work or leave the repository in the middle of a rebase.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use gitnotes_git2::api::types::PushIntegrateKind;
use gitnotes_git2::engine::{ops, ops_remote};
use uuid::Uuid;

fn git(dir: &Path, args: &[&str]) -> String {
    let out = Command::new("git")
        .args(["-c", "user.name=T", "-c", "user.email=t@example.com"])
        .args(args)
        .current_dir(dir)
        .output()
        .expect("git runs");
    assert!(out.status.success(), "git {args:?}: {}", String::from_utf8_lossy(&out.stderr));
    String::from_utf8_lossy(&out.stdout).trim().to_string()
}

struct TempDir(PathBuf);

impl TempDir {
    fn new() -> Self {
        let dir = std::env::temp_dir().join(format!("gn-branch-{}", Uuid::new_v4()));
        fs::create_dir_all(&dir).unwrap();
        TempDir(dir)
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn commit(dir: &Path, file: &str, text: &str, message: &str) {
    fs::write(dir.join(file), text).unwrap();
    git(dir, &["add", "-A"]);
    git(dir, &["commit", "-q", "-m", message]);
}

/// `main` and `other` hold different versions of `a.md`; only `other` has
/// `new.md`. `main` is checked out.
fn two_branches() -> TempDir {
    let tmp = TempDir::new();
    let dir = tmp.0.as_path();
    git(dir, &["init", "-q", "-b", "main"]);
    fs::write(dir.join("same.md"), "same\n").unwrap();
    commit(dir, "a.md", "main\n", "seed");
    git(dir, &["switch", "-q", "-c", "other"]);
    fs::write(dir.join("new.md"), "committed\n").unwrap();
    commit(dir, "a.md", "other\n", "other");
    git(dir, &["switch", "-q", "main"]);
    tmp
}

#[test]
fn checkout_switches_a_clean_tree() {
    let tmp = two_branches();
    ops::checkout_branch(&tmp.0, "other", "origin").unwrap();
    assert_eq!(git(&tmp.0, &["branch", "--show-current"]), "other");
    assert_eq!(fs::read_to_string(tmp.0.join("a.md")).unwrap(), "other\n");
    assert_eq!(git(&tmp.0, &["status", "--porcelain"]), "");
}

#[test]
fn checkout_refuses_to_overwrite_an_uncommitted_edit() {
    let tmp = two_branches();
    fs::write(tmp.0.join("a.md"), "my edit\n").unwrap();
    let error = ops::checkout_branch(&tmp.0, "other", "origin").unwrap_err();
    assert!(error.to_string().contains("commit or discard"), "{error}");
    assert_eq!(fs::read_to_string(tmp.0.join("a.md")).unwrap(), "my edit\n");
    assert_eq!(git(&tmp.0, &["branch", "--show-current"]), "main");
}

#[test]
fn checkout_refuses_to_overwrite_an_untracked_file() {
    let tmp = two_branches();
    fs::write(tmp.0.join("new.md"), "never committed\n").unwrap();
    assert!(ops::checkout_branch(&tmp.0, "other", "origin").is_err());
    assert_eq!(fs::read_to_string(tmp.0.join("new.md")).unwrap(), "never committed\n");
    assert_eq!(git(&tmp.0, &["branch", "--show-current"]), "main");
}

#[test]
fn checkout_keeps_edits_the_other_branch_does_not_touch() {
    let tmp = two_branches();
    fs::write(tmp.0.join("same.md"), "my edit\n").unwrap();
    ops::checkout_branch(&tmp.0, "other", "origin").unwrap();
    assert_eq!(fs::read_to_string(tmp.0.join("same.md")).unwrap(), "my edit\n");
    assert_eq!(git(&tmp.0, &["branch", "--show-current"]), "other");
}

/// The same edit made on two devices: replaying the local commit adds nothing.
#[test]
fn push_skips_a_local_commit_the_remote_already_has() {
    let tmp = TempDir::new();
    let bare = tmp.0.join("remote.git");
    let (a, b) = (tmp.0.join("a"), tmp.0.join("b"));
    git(&tmp.0, &["init", "-q", "--bare", "-b", "main", bare.to_str().unwrap()]);
    git(&tmp.0, &["clone", "-q", bare.to_str().unwrap(), b.to_str().unwrap()]);
    commit(&b, "a.md", "one\n", "seed");
    git(&b, &["push", "-q", "origin", "HEAD:main"]);
    git(&tmp.0, &["clone", "-q", bare.to_str().unwrap(), a.to_str().unwrap()]);
    commit(&b, "a.md", "two\n", "from b");
    git(&b, &["push", "-q", "origin", "HEAD:main"]);

    commit(&a, "a.md", "two\n", "from a");
    commit(&a, "mine.md", "mine\n", "only on a");
    let result = ops_remote::push_with_integrate(&a, "origin", None, |_| {}).unwrap();

    assert!(result.pushed, "{}", result.message);
    assert!(matches!(result.kind, PushIntegrateKind::Rebased));
    assert_eq!(git(&bare, &["log", "--format=%s", "main"]), "only on a\nfrom b\nseed");
    assert_eq!(git(&a, &["branch", "--show-current"]), "main");
    assert!(!a.join(".git/rebase-merge").exists());
}
