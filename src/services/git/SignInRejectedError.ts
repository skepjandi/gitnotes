/** The server did not accept the stored sign-in, so retrying cannot help. */
export class SignInRejectedError extends Error {
  constructor(readonly repoPath: string) {
    super(`The server rejected the sign-in for ${repoPath}.`);
    this.name = 'SignInRejectedError';
  }
}
