/**
 * Pure helpers for arbitrary-host SSH remotes: URL parsing, the repo path a
 * remote maps to on disk, and decoding the typed failures the native git
 * engine reports through error text (host-key refusals, key-import problems).
 */

export interface ParsedSshUrl {
  /** Login name from the URL, when present. */
  user: string | null;
  host: string;
  port: number;
  /** Remote path without a leading `/` for scp-style URLs; verbatim otherwise. */
  path: string;
}

const DEFAULT_SSH_PORT = 22;
const HOST_PATTERN = /^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$|^\[[0-9A-Fa-f:.]+\]$/;

function parseAuthority(authority: string): { user: string | null; host: string; port: number } | null {
  const at = authority.lastIndexOf('@');
  const user = at >= 0 ? authority.slice(0, at) : null;
  const hostPort = at >= 0 ? authority.slice(at + 1) : authority;
  if (user !== null && user.length === 0) return null;

  let host = hostPort;
  let port = DEFAULT_SSH_PORT;
  const bracketed = hostPort.startsWith('[');
  const portMatch = bracketed ? hostPort.match(/^(\[[^\]]+\]):(\d+)$/) : hostPort.match(/^([^:]+):(\d+)$/);
  if (portMatch) {
    host = portMatch[1];
    port = Number(portMatch[2]);
  }
  if (!HOST_PATTERN.test(host)) return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { user, host: host.toLowerCase(), port };
}

/**
 * Parse `ssh://[user@]host[:port]/path` and scp-like `[user@]host:path` remotes.
 * Returns null for anything else (https, file paths, `owner/repo`).
 */
export function parseSshUrl(input: string): ParsedSshUrl | null {
  const url = input.trim();
  if (!url || url.includes('\\')) return null;

  const schemeMatch = url.match(/^(?:git\+)?ssh:\/\/([^/]+)(\/.*)?$/i);
  if (schemeMatch) {
    const authority = parseAuthority(schemeMatch[1]);
    const path = schemeMatch[2] ?? '';
    if (!authority || path.replace(/\//g, '').length === 0) return null;
    return { ...authority, path };
  }
  if (url.includes('://')) return null;

  const scpMatch = url.match(/^([^:/]+):(.+)$/);
  if (!scpMatch) return null;
  // `git@host:2200/owner/repo` is a port written scp-style, which git reads as
  // port 22 with a path starting `2200/`. Refuse it rather than dial the wrong port.
  if (/^\d+$/.test(scpMatch[2].split('/')[0])) return null;
  const authority = parseAuthority(scpMatch[1]);
  if (!authority || authority.port !== DEFAULT_SSH_PORT) return null;
  return { ...authority, path: scpMatch[2] };
}

/**
 * A port typed into a settings field: blank is "use the default" (`port: null`),
 * anything else must be a whole number from 1 to 65535.
 */
export function parseSshPortInput(input: string): { valid: boolean; port: number | null } {
  const text = input.trim();
  if (text === '') return { valid: true, port: null };
  const port = /^\d{1,5}$/.test(text) ? Number(text) : NaN;
  return port >= 1 && port <= 65535 ? { valid: true, port } : { valid: false, port: null };
}

export function isSshUrl(url: string): boolean {
  return parseSshUrl(url) !== null;
}

/** Identity of an SSH server for host-key pins and per-server keys. */
export function sshServerKey(parsed: Pick<ParsedSshUrl, 'host' | 'port'>): string {
  return `${parsed.host.toLowerCase()}:${parsed.port}`;
}

/** `sshServerKey` of a remote URL, or null when it is not an SSH remote. */
export function sshServerKeyOf(url: string): string | null {
  const parsed = parseSshUrl(url);
  return parsed ? sshServerKey(parsed) : null;
}

function slug(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
}

/**
 * The `owner/repo` path an SSH remote is stored under (clone directory and
 * display name). `owner` is the server (`host`, or `host_port` off port 22);
 * `repo` joins the remote path segments so repos with the same final segment
 * on one server stay distinct.
 */
export function repoPathForSshUrl(input: string): string | null {
  const parsed = parseSshUrl(input);
  if (!parsed) return null;
  const hostOwner = slug(parsed.port === DEFAULT_SSH_PORT ? parsed.host : `${parsed.host}_${parsed.port}`);
  const owner = /^[A-Za-z0-9-]+$/.test(hostOwner) ? `${hostOwner}_ssh` : hostOwner;
  const segments = parsed.path
    .split('/')
    .map((segment) => segment.replace(/^~/, ''))
    .filter((segment) => segment.length > 0)
    .map(slug)
    .filter((segment) => segment.length > 0);
  if (segments.length === 0) return null;
  const last = segments.length - 1;
  segments[last] = segments[last].replace(/\.git$/i, '');
  const repo = segments.filter((segment) => segment.length > 0).join('-');
  if (!owner || !repo || /^\.+$/.test(repo)) return null;
  return `${owner}/${repo}`;
}

export type HostKeyFailureKind = 'unknown' | 'changed';

export interface HostKeyFailure {
  kind: HostKeyFailureKind;
  host: string;
  keyType: string;
  /** Fingerprint the server presented (`SHA256:...`). */
  fingerprint: string;
  /** Fingerprint that was pinned, when `kind === 'changed'`. */
  expected: string | null;
}

const HOST_KEY_FAILURE_PATTERN =
  /GITNOTES_SSH_HOSTKEY (unknown|changed) host=(\S+?) type=(\S+?) fingerprint=(SHA256:[A-Za-z0-9+/]+)(?: expected=(SHA256:[A-Za-z0-9+/]+))?/;

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message);
  }
  return String(error ?? '');
}

/** Decode a host-key refusal reported by the native engine, if `error` is one. */
export function parseHostKeyFailure(error: unknown): HostKeyFailure | null {
  const match = messageOf(error).match(HOST_KEY_FAILURE_PATTERN);
  if (!match) return null;
  return {
    kind: match[1] as HostKeyFailureKind,
    host: match[2],
    keyType: match[3],
    fingerprint: match[4],
    expected: match[5] ?? null,
  };
}

/** Error raised when an SSH host key was refused and not (or could not be) trusted. */
export class SshHostKeyError extends Error {
  readonly failure: HostKeyFailure;

  constructor(failure: HostKeyFailure) {
    super(
      failure.kind === 'changed'
        ? `SSH host key for ${failure.host} changed (pinned ${failure.expected}, server presented ${failure.fingerprint}). Not connecting.`
        : `SSH host key for ${failure.host} is not trusted yet (${failure.fingerprint}).`,
    );
    this.name = 'SshHostKeyError';
    this.failure = failure;
  }
}

export type SshKeyImportProblem = 'passphrase_required' | 'passphrase_incorrect' | 'invalid';

const KEY_IMPORT_PATTERN = /GITNOTES_SSH_KEY (passphrase_required|passphrase_incorrect|invalid)/;

/** Decode a key-import failure reported by the native engine, if `error` is one. */
export function parseSshKeyImportProblem(error: unknown): SshKeyImportProblem | null {
  const match = messageOf(error).match(KEY_IMPORT_PATTERN);
  return match ? (match[1] as SshKeyImportProblem) : null;
}
