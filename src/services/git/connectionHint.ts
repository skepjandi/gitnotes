/**
 * Guidance appended to clone/fetch failures where the app never reached the
 * server (TCP connect timeout or refusal, DNS failure). libgit2 reports these
 * as "failed to connect to <host>: Connection timed out" with no hint at which
 * address or port was dialed, which is the usual symptom of a VPN / reverse
 * proxy that isn't forwarding the port the app is using.
 */

const UNREACHABLE_PATTERN =
  /failed to connect to|failed to resolve address|connection timed out|operation timed out|connection refused|network is unreachable|no route to host|could not resolve host/i;

export function isUnreachableHostError(message: string): boolean {
  return UNREACHABLE_PATTERN.test(message);
}

export interface ConnectionHintContext {
  /** The failed attempt used SSH rather than HTTPS. */
  ssh: boolean;
  /** The host's SSH port can be set in Settings (Gitea / Forgejo). */
  sshPortConfigurable: boolean;
}

export function connectionHint({ ssh, sshPortConfigurable }: ConnectionHintContext): string {
  if (ssh) {
    const port = sshPortConfigurable
      ? 'SSH uses its own port (22 unless your server changed it), not the web port: set it in Settings under this host. '
      : 'SSH uses its own port, separate from the web port. ';
    return (
      `Couldn't reach the SSH server. ${port}` +
      'Behind a reverse proxy or VPN (Netbird, Tailscale, Cloudflare), that TCP port must be forwarded too. ' +
      'Or switch SSH off for this host to clone over HTTPS with your token.'
    );
  }
  return (
    "Couldn't reach the server. Check that your VPN or proxy (Netbird, Tailscale…) is connected on this device, " +
    'and that the host URL you entered (for example https://git.example.com/api/v1) opens from this device.'
  );
}

const SSH_AUTH_REJECTED_PATTERN =
  /remote rejected authentication|failed to start SSH session|failed getting banner|authentication required but no callback set|permission denied \(publickey\)/i;

/**
 * An SSH connection or login failure after the TCP connection opened. libgit2
 * reports an unregistered key, a wrong or missing passphrase, a missing
 * username, a proxy that forwards the port to the wrong service and a server
 * that drops the session after repeated failures with generic text, so the
 * hint lists every cause the user can fix without claiming which one it was.
 */
export function isSshAuthRejectedError(message: string): boolean {
  return SSH_AUTH_REJECTED_PATTERN.test(message);
}

export function sshAuthHint(): string {
  return (
    'The SSH connection or login failed. This can mean the server refused the key, no login was offered, or the connection was dropped before login. Check that: ' +
    '(1) the public key matching this private key is added to your Gitea, Forgejo or GitLab account under Settings → SSH / GPG Keys, ' +
    'on the same account that can open this repository; ' +
    '(2) if the key has a passphrase, you entered it correctly; ' +
    '(3) the SSH URL starts with git@ (for example ssh://git@host:2222/owner/repo.git); ' +
    '(4) the port in the URL is your server\'s SSH port, and that any reverse proxy or VPN (Netbird, Tailscale, Cloudflare) forwards it as plain TCP to the SSH service, not to the web port. ' +
    'If this repeats, wait a minute: some servers block a device after several failed logins.'
  );
}

/** `message` plus guidance when it is an unreachable-host or SSH-login failure; unchanged otherwise. */
export function withConnectionHint(message: string, context: ConnectionHintContext): string {
  if (isUnreachableHostError(message)) return `${message}\n\n${connectionHint(context)}`;
  if (context.ssh && isSshAuthRejectedError(message)) return `${message}\n\n${sshAuthHint()}`;
  return message;
}
