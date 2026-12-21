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

/** `message` plus guidance when it is an unreachable-host failure; unchanged otherwise. */
export function withConnectionHint(message: string, context: ConnectionHintContext): string {
  return isUnreachableHostError(message) ? `${message}\n\n${connectionHint(context)}` : message;
}
