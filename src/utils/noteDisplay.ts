import type { Note } from '../models/Note';
import { fileNameSlug } from './slug';

export interface NoteDisplayParts {
  name: string;
  /** Folder path relative to the repo root, without leading or trailing slashes. Null for root-level notes. */
  folder: string | null;
}

function trimSlashes(path: string): string {
  return path.replace(/^\/+|\/+$/g, '');
}

/** Whether the app named the file after this title: `Buy Milk!` is saved as `buy-milk` or `buy-milk-1`. */
function isNamedAfter(fileName: string, title: string): boolean {
  // A pulled note's title is its file name with the separators taken out.
  if (title === fileName.replace(/[-_]/g, ' ')) return false;
  const slug = fileNameSlug(title);
  return fileName.startsWith(slug) && /^(-?\d+)?$/.test(fileName.slice(slug.length));
}

/**
 * Splits a note into the name shown as its title and the folder shown beneath
 * it. A title the user typed is shown as typed. Otherwise the file name is used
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
    const title = note.title.trim();
    return { name: title && isNamedAfter(fileName, title) ? title : fileName || note.title, folder };
  }

  const folder = note.folderPath ? trimSlashes(note.folderPath) : '';
  return { name: note.title, folder: folder || null };
}
