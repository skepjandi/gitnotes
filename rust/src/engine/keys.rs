//! SSH key generation.
//!
//! Ported from GitSync `generate_ssh_key` (git_manager.rs:4223) using
//! osshkeys. ED25519 only — the resulting PEM is ~400 bytes and fits the
//! ~2 KB secure-store limit that the auth layer enforces.
//!
//! When a passphrase is given the private key is encrypted (AES-256-CTR,
//! OpenSSH format); otherwise it is written unencrypted.

use osshkeys::error::ErrorKind;
use osshkeys::{KeyPair, KeyType};

use crate::api::types::ImportedKey;
use crate::engine::error::{EngineError, Result};

/// Stable prefix of key-import failures; the JS layer matches on the reason
/// that follows (`passphrase_required`, `passphrase_incorrect`, `invalid`).
pub const KEY_ERROR_MARKER: &str = "GITNOTES_SSH_KEY";

/// Normalise a pasted private key: LF line endings, no surrounding blank
/// space, exactly one trailing newline (libssh2 rejects keys without it).
pub fn normalize_private_key(private_key: &str) -> String {
    let mut normalized = private_key.replace("\r\n", "\n").replace('\r', "\n");
    normalized = normalized.trim().to_string();
    normalized.push('\n');
    normalized
}

/// Parse a user-supplied private key (OpenSSH or PEM; RSA, ECDSA, ed25519),
/// deriving its public half and fingerprint.
pub fn import_private_key(private_key: &str, passphrase: Option<&str>) -> Result<ImportedKey> {
    let passphrase = passphrase.filter(|value| !value.is_empty());
    let normalized = normalize_private_key(private_key);
    if !normalized.contains("-----BEGIN") {
        return Err(EngineError::Invalid(format!(
            "{KEY_ERROR_MARKER} invalid: not a PEM or OpenSSH private key"
        )));
    }

    let pair = KeyPair::from_keystr(&normalized, passphrase).map_err(|e| {
        let reason = match (e.kind(), passphrase) {
            (ErrorKind::IncorrectPass, None) => "passphrase_required",
            (ErrorKind::IncorrectPass, Some(_)) => "passphrase_incorrect",
            _ => "invalid",
        };
        EngineError::Invalid(format!("{KEY_ERROR_MARKER} {reason}: {e}"))
    })?;

    let public_key = pair
        .serialize_publickey()
        .map_err(|e| EngineError::Other(format!("public key serialization failed: {e}")))?;
    let parsed = ssh_key::PublicKey::from_openssh(&public_key)
        .map_err(|e| EngineError::Other(format!("public key parse failed: {e}")))?;

    Ok(ImportedKey {
        private_key: normalized,
        public_key: public_key.trim().to_string(),
        key_type: parsed.algorithm().as_str().to_string(),
        fingerprint: parsed.fingerprint(ssh_key::HashAlg::Sha256).to_string(),
    })
}

/// Generate an ed25519 keypair, returning `(private_pem, public_openssh)`.
pub fn generate_ed25519_key(passphrase: Option<&str>) -> Result<(String, String)> {
    let key_pair = KeyPair::generate(KeyType::ED25519, 256)
        .map_err(|e| EngineError::Other(format!("key generation failed: {e}")))?;

    let cipher = if passphrase.is_some() {
        osshkeys::cipher::Cipher::Aes256_Ctr
    } else {
        osshkeys::cipher::Cipher::Null
    };
    let private_key = key_pair
        .serialize_openssh(passphrase, cipher)
        .map_err(|e| EngineError::Other(format!("private key serialization failed: {e}")))?;

    let public_key = key_pair
        .serialize_publickey()
        .map_err(|e| EngineError::Other(format!("public key serialization failed: {e}")))?;

    Ok((private_key, public_key))
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::Engine as _;

    #[test]
    fn generates_ed25519_openssh_keypair() {
        let (private_key, public_key) = generate_ed25519_key(None).expect("keygen");
        assert!(public_key.starts_with("ssh-ed25519 "), "public key format");
        assert!(private_key.contains("-----BEGIN OPENSSH PRIVATE KEY-----"));
    }

    fn marker_reason(error: EngineError) -> String {
        match error {
            EngineError::Invalid(message) => message
                .strip_prefix(KEY_ERROR_MARKER)
                .and_then(|rest| rest.trim_start().split(':').next())
                .unwrap_or("")
                .to_string(),
            other => panic!("expected Invalid, got {other:?}"),
        }
    }

    #[test]
    fn imports_generated_openssh_key_and_derives_public_half() {
        let (private_key, public_key) = generate_ed25519_key(None).expect("keygen");
        let imported = import_private_key(&private_key, None).expect("import");
        assert_eq!(imported.key_type, "ssh-ed25519");
        assert!(imported.fingerprint.starts_with("SHA256:"));
        let derived = imported.public_key.split_whitespace().nth(1);
        assert_eq!(derived, public_key.split_whitespace().nth(1));
    }

    #[test]
    fn import_normalises_crlf_and_missing_trailing_newline() {
        let (private_key, _) = generate_ed25519_key(None).expect("keygen");
        let mangled = private_key.trim_end().replace('\n', "\r\n");
        let imported = import_private_key(&mangled, None).expect("import");
        assert!(!imported.private_key.contains('\r'));
        assert!(imported.private_key.ends_with('\n'));
        assert!(!imported.private_key.ends_with("\n\n"));
    }

    #[test]
    fn import_requires_then_validates_the_passphrase() {
        let (encrypted, _) = generate_ed25519_key(Some("hunter2")).expect("keygen");
        let required = import_private_key(&encrypted, None).unwrap_err();
        assert_eq!(marker_reason(required), "passphrase_required");
        let wrong = import_private_key(&encrypted, Some("nope")).unwrap_err();
        assert_eq!(marker_reason(wrong), "passphrase_incorrect");
        let imported = import_private_key(&encrypted, Some("hunter2")).expect("import");
        assert_eq!(imported.key_type, "ssh-ed25519");
    }

    #[test]
    fn empty_passphrase_is_treated_as_none() {
        let (private_key, _) = generate_ed25519_key(None).expect("keygen");
        assert!(import_private_key(&private_key, Some("")).is_ok());
    }

    #[test]
    fn imports_rsa_and_ecdsa_pem_keys() {
        for (key_type, bits, expected) in [
            (KeyType::RSA, 2048, "ssh-rsa"),
            (KeyType::ECDSA, 256, "ecdsa-sha2-nistp256"),
        ] {
            let pair = KeyPair::generate(key_type, bits).expect("generate");
            let pem = pair.serialize_pem(None).expect("serialize pem");
            let imported = import_private_key(&pem, None).expect("import pem");
            assert_eq!(imported.key_type, expected);
        }
    }

    #[test]
    fn rejects_text_that_is_not_a_private_key() {
        let reason = marker_reason(import_private_key("hello world", None).unwrap_err());
        assert_eq!(reason, "invalid");
        let (_, public_key) = generate_ed25519_key(None).expect("keygen");
        let reason = marker_reason(import_private_key(&public_key, None).unwrap_err());
        assert_eq!(reason, "invalid");
        let truncated =
            "-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----";
        let reason = marker_reason(import_private_key(truncated, None).unwrap_err());
        assert_eq!(reason, "invalid");
    }

    #[test]
    fn passphrase_encrypts_the_private_key() {
        let (encrypted, _) = generate_ed25519_key(Some("hunter2")).expect("keygen");
        let body = encrypted
            .lines()
            .skip(1)
            .take_while(|line| !line.starts_with("-----END"))
            .collect::<String>();
        let decoded = base64::engine::general_purpose::STANDARD
            .decode(body)
            .expect("valid base64 body");
        let text = String::from_utf8_lossy(&decoded);
        assert!(
            text.contains("aes256-ctr"),
            "cipher embedded in body: {text:?}"
        );
    }
}
