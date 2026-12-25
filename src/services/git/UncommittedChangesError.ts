/** A pull was refused because it would overwrite files changed on this device. */
export class UncommittedChangesError extends Error {
  constructor(readonly repoPath: string) {
    super(`Commit or discard your changes in ${repoPath} to get the new versions from the server.`);
    this.name = 'UncommittedChangesError';
  }
}
