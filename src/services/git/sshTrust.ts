/**
 * Trust-on-first-use for SSH host keys.
 *
 * The native engine refuses any SSH server whose host key is not pinned and
 * reports the fingerprint it saw. This module turns that refusal into a user
 * decision: a fingerprint already pinned for the server is reused silently,
 * otherwise the user is asked (first contact, or a key that changed) and the
 * accepted fingerprint is pinned in `AccountStorage` for later operations.
 */

import { Alert, AppState } from 'react-native';
import i18n from 'i18next';
import { AccountStorage } from '../AccountStorage';
import { SshHostKeyError, type HostKeyFailure } from './sshRemote';

export type HostKeyPrompt = (failure: HostKeyFailure, serverKey: string) => Promise<boolean>;

function translate(key: string, fallback: string, options?: Record<string, unknown>): string {
  return i18n.isInitialized ? i18n.t(key, { defaultValue: fallback, ...options }) : fallback;
}

function interpolate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => values[name] ?? '');
}

/** Ask the user, with a native alert, whether to trust the presented host key. */
export const alertHostKeyPrompt: HostKeyPrompt = (failure, serverKey) =>
  new Promise<boolean>((resolve) => {
    if (AppState.currentState !== 'active') {
      resolve(false);
      return;
    }
    const values = {
      server: serverKey,
      keyType: failure.keyType,
      fingerprint: failure.fingerprint,
      expected: failure.expected ?? '',
    };
    const changed = failure.kind === 'changed';
    const title = changed
      ? translate('sshTrust.changedTitle', 'Host key changed')
      : translate('sshTrust.unknownTitle', 'Trust this SSH server?');
    const message = interpolate(
      changed
        ? translate(
            'sshTrust.changedBody',
            '{{server}} now presents a different host key.\n\nPinned: {{expected}}\nNow: {{fingerprint}} ({{keyType}})\n\nThis can mean the server was reinstalled, or that someone is intercepting the connection. Only continue if you expected this.',
          )
        : translate(
            'sshTrust.unknownBody',
            'First connection to {{server}}.\n\nHost key ({{keyType}}):\n{{fingerprint}}\n\nCompare it with the fingerprint your server reports (ssh-keygen -lf /etc/ssh/ssh_host_*_key.pub) before trusting it.',
          ),
      values,
    );
    Alert.alert(
      title,
      message,
      [
        { text: translate('common.cancel', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
        {
          text: changed ? translate('sshTrust.trustNew', 'Trust new key') : translate('sshTrust.trust', 'Trust'),
          style: changed ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });

let prompt: HostKeyPrompt = alertHostKeyPrompt;

/** Test seam: replace the user prompt. Returns a restore function. */
export function setHostKeyPromptForTests(replacement: HostKeyPrompt): () => void {
  const previous = prompt;
  prompt = replacement;
  return () => {
    prompt = previous;
  };
}

const inFlight = new Map<string, Promise<boolean>>();

async function decide(failure: HostKeyFailure, serverKey: string): Promise<boolean> {
  if (failure.kind === 'unknown') {
    const known = await AccountStorage.getKnownSshHost(serverKey);
    if (known?.fingerprint === failure.fingerprint) return true;
  }
  if (!(await prompt(failure, serverKey))) return false;
  await AccountStorage.setKnownSshHost(serverKey, {
    fingerprint: failure.fingerprint,
    keyType: failure.keyType,
  });
  return true;
}

/**
 * Resolve a refused host key for `serverKey` (`host:port`). Resolves true when
 * the fingerprint is now pinned and the operation can be retried. Concurrent
 * calls for one server and fingerprint share a single prompt.
 */
export function trustHostKey(failure: HostKeyFailure, serverKey: string): Promise<boolean> {
  const dedupeKey = `${serverKey}|${failure.kind}|${failure.fingerprint}`;
  const pending = inFlight.get(dedupeKey);
  if (pending) return pending;
  const decision = decide(failure, serverKey).finally(() => {
    inFlight.delete(dedupeKey);
  });
  inFlight.set(dedupeKey, decision);
  return decision;
}

/** Throw the typed error for a refused key the user did not (or could not) accept. */
export function rejectHostKey(failure: HostKeyFailure): never {
  throw new SshHostKeyError(failure);
}
