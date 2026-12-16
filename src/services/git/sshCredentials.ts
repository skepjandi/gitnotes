/**
 * Builds the native SSH credential for a repository from stored key material
 * and the pinned host key of its server.
 */

import { AccountStorage } from '../AccountStorage';
import type { GitRepository } from '../GitService';
import { parseSshUrl, sshServerKey } from './sshRemote';

export interface SshCredential {
  kind: 'SSH';
  username: string;
  privateKey: string;
  publicKey: string;
  passphrase: string | null;
  hostKeySha256: string | null;
}

/**
 * The SSH credential for `repo` talking to `remoteUrl`, or null when the
 * remote is not SSH or no key is stored for it.
 *
 * Arbitrary-host repos (`provider === 'ssh'`) use the key stored for their
 * server. Hosted-provider repos use the host connection's key when SSH is
 * enabled for that host.
 */
export async function sshCredentialForRepo(
  repo: Pick<GitRepository, 'provider' | 'hostId'> | undefined,
  remoteUrl: string | null | undefined,
): Promise<SshCredential | null> {
  const parsed = remoteUrl ? parseSshUrl(remoteUrl) : null;
  if (!repo || !parsed) return null;
  const serverKey = sshServerKey(parsed);

  let key: { privateKey: string; publicKey: string; passphrase: string | null; username: string } | null = null;
  if (repo.provider === 'ssh') {
    key = await AccountStorage.getServerSshKey(serverKey);
  } else if (repo.hostId && (await AccountStorage.getHostUseSsh(repo.hostId))) {
    const hostKey = await AccountStorage.getSshKey(repo.hostId);
    key = hostKey ? { ...hostKey, passphrase: null, username: parsed.user ?? 'git' } : null;
  }
  if (!key) return null;

  const pin = await AccountStorage.getKnownSshHost(serverKey);
  return {
    kind: 'SSH',
    username: parsed.user ?? key.username,
    privateKey: key.privateKey,
    publicKey: key.publicKey,
    passphrase: key.passphrase,
    hostKeySha256: pin?.fingerprint ?? null,
  };
}
