import type { Note } from '../models/Note';

export interface NoteDisplayParts {
  name: string;
  /** Folder path relative to the repo root, without leading or trailing slashes. Null for root-level notes. */
  folder: string | null;
}

function trimSlashes(path: string): string {
  return path.replace(/^\/+|\/+$/g, '');
}

/**
 * Splits a note into the filename shown as its title and the folder shown
 * beneath it. Prefers `filePath` (the repo path, e.g. `Test/Books/rest.md`)
 * because the stored `title` of pulled notes is lossy (`Test Books rest`).
 * The folder format matches the Notes list folder filter, so it can be
 * passed straight to it.
 */
export function getNoteDisplayParts(note: Pick<Note, 'title' | 'filePath' | 'folderPath'>): NoteDisplayParts {
  if (note.filePath) {
    const path = trimSlashes(note.filePath);
    const slash = path.lastIndexOf('/');
    const fileName = path.slice(slash + 1).replace(/\.[^.]+$/, '');
    const folder = slash > 0 ? path.slice(0, slash) : null;
    return { name: fileName || note.title, folder };
  }

  const folder = note.folderPath ? trimSlashes(note.folderPath) : '';
  return { name: note.title, folder: folder || null };
}
