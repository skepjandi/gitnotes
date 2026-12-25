import { Attachment } from './Attachment';

export type NoteFormat = 'markdown' | 'neorg' | 'org' | 'pdf' | 'json';

export const NOTE_COLOR_VALUES = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'gray',
] as const;
export type NoteColor = (typeof NOTE_COLOR_VALUES)[number];

export function isNoteColor(value: unknown): value is NoteColor {
  return typeof value === 'string' && (NOTE_COLOR_VALUES as readonly string[]).includes(value);
}

export interface NoteGitHubLink {
  owner: string;
  repo: string;
  issueNumber?: number;
  milestoneNumber?: number;
  prNumber?: number;
  htmlUrl?: string;
  title?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  tags: string[];
  color?: NoteColor;
  repo?: string;
  branch?: string;
  commit?: string;
  folderPath?: string;
  filePath?: string;
  isPinned?: boolean;
  format?: NoteFormat;
  github?: NoteGitHubLink;
  attachments?: Attachment[];
  accountId?: string;
}

export interface NoteCreateInput {
  title: string;
  content: string;
  tags?: string[];
  color?: NoteColor | null;
  repo?: string;
  branch?: string;
  commit?: string;
  folderPath?: string;
  filePath?: string;
  isPinned?: boolean;
  format?: NoteFormat;
  attachments?: Attachment[];
  accountId?: string;
  createdAt?: number;
  updatedAt?: number;
  /** Deprecated and ignored; all note creation uses the working-tree-first flow. */
  isAiCreated?: boolean;
}

export interface NoteUpdateInput {
  id: string;
  title?: string;
  content?: string;
  tags?: string[];
  color?: NoteColor | null;
  repo?: string;
  branch?: string;
  commit?: string;
  folderPath?: string;
  filePath?: string;
  isPinned?: boolean;
  format?: NoteFormat;
  attachments?: Attachment[];
  accountId?: string;
}

export function createNote(input: NoteCreateInput): Note {
  const now = Date.now();
  return {
    id: generateId(),
    title: input.title,
    content: input.content,
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? input.createdAt ?? now,
    tags: input.tags || [],
    color: input.color === null ? undefined : input.color,
    repo: input.repo,
    branch: input.branch,
    commit: input.commit,
    folderPath: input.folderPath,
    filePath: input.filePath,
    isPinned: input.isPinned || false,
    format: input.format || 'markdown',
    attachments: input.attachments || [],
    accountId: input.accountId,
  };
}

export function updateNote(existing: Note, input: Partial<NoteCreateInput>): Note {
  // `color === null` means "clear the color"; `undefined` means "leave unchanged".
  const nextColor =
    input.color === null
      ? undefined
      : input.color !== undefined
        ? input.color
        : existing.color;
  return {
    ...existing,
    title: input.title ?? existing.title,
    content: input.content ?? existing.content,
    tags: input.tags ?? existing.tags,
    color: nextColor,
    repo: input.repo ?? existing.repo,
    branch: input.branch ?? existing.branch,
    commit: input.commit ?? existing.commit,
    folderPath: input.folderPath ?? existing.folderPath,
    filePath: input.filePath ?? existing.filePath,
    isPinned: input.isPinned ?? existing.isPinned,
    format: input.format ?? existing.format,
    attachments: input.attachments ?? existing.attachments,
    accountId: input.accountId ?? existing.accountId,
    updatedAt: Date.now(),
  };
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

export function sortNotesByUpdated(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function sortNotesWithPinnedFirst(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => {
    const aPinned = a.isPinned ? 1 : 0;
    const bPinned = b.isPinned ? 1 : 0;
    if (aPinned !== bPinned) {
      return bPinned - aPinned;
    }
    if (b.updatedAt !== a.updatedAt) {
      return b.updatedAt - a.updatedAt;
    }
    if (b.createdAt !== a.createdAt) {
      return b.createdAt - a.createdAt;
    }
    return b.id.localeCompare(a.id);
  });
}

export function filterNotesBySearch(notes: Note[], searchQuery: string): Note[] {
  const words = searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return notes;
  return notes.filter((note) => {
    const texts = [note.title, ...note.tags];
    if (note.format !== 'pdf') texts.push(note.content);
    const lowered = texts.map((text) => text.toLowerCase());
    return words.every((word) => lowered.some((text) => text.includes(word)));
  });
}

export function filterNotesByFolder(notes: Note[], folderPath: string | null): Note[] {
  if (folderPath === null || folderPath === undefined) return notes;

  const normalize = (value: string): string => {
    const trimmed = value.trim();
    if (!trimmed) return '/';
    const withoutTrailingSlash = trimmed.replace(/\/+$/, '');
    if (!withoutTrailingSlash) return '/';
    return withoutTrailingSlash.startsWith('/') ? withoutTrailingSlash : `/${withoutTrailingSlash}`;
  };

  const targetPath = normalize(folderPath);
  return notes.filter((note) => {
    if (!note.folderPath) return false;
    return normalize(note.folderPath) === targetPath;
  });
}

export function getNotesInFolderAndSubfolders(notes: Note[], folderPath: string): Note[] {
  return notes.filter(note => {
    if (!note.folderPath) return folderPath === '/';
    return note.folderPath === folderPath || note.folderPath.startsWith(folderPath + '/');
  });
}

export function getNoteFileExtension(format?: NoteFormat): string {
  switch (format) {
    case 'neorg': return '.norg';
    case 'org': return '.org';
    case 'pdf': return '.pdf';
    case 'json': return '.json';
    default: return '.md';
  }
}

export function isNeorgNote(note: Note): boolean {
  return note.format === 'neorg';
}

export function getSupportedFileExtensions(): string[] {
  return ['.md', '.norg', '.org', '.pdf', '.json'];
}

export function isSupportedFileExtension(filename: string): boolean {
  const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
  return getSupportedFileExtensions().includes(ext);
}

export function deriveFolderPath(filePath: string | undefined): string | undefined {
  if (!filePath) return undefined;
  const lastSlash = filePath.lastIndexOf('/');
  if (lastSlash <= 0) return undefined;
  return filePath.substring(0, lastSlash);
}

/** Folder a note is in, read from its file; `/` is the top of the repository. */
export function getNoteFolderPath(note: Pick<Note, 'filePath' | 'folderPath'>): string | undefined {
  return note.filePath ? (deriveFolderPath(note.filePath) ?? '/') : note.folderPath;
}
