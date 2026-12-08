export interface CommitAuthor {
  name: string;
  email: string;
}

const FALLBACK_AUTHOR_NAME = 'GitNotes';
const FALLBACK_AUTHOR_EMAIL = 'gitnotes@local';

/**
 * libgit2 rejects signatures with an empty name or email, which surfaces as
 * "Call to function 'gitEngine.commit' has been rejected". Used where a commit
 * must not be blocked on author setup (note saves, renames, conflict
 * resolution, reverts); explicit staging UIs still prompt for a real identity.
 */
export function withAuthorFallbacks(author: CommitAuthor): CommitAuthor {
  return {
    name: author.name.trim() || FALLBACK_AUTHOR_NAME,
    email: author.email.trim() || FALLBACK_AUTHOR_EMAIL,
  };
}
