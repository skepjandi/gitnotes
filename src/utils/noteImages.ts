import type { NoteFormat } from '../models/Note';
import { joinFileUri } from './fileUri';

const EXTENSION = String.raw`\.(?:png|jpe?g|gif|webp|svg|bmp|heic|heif)`;

/** Image references as [prefix, path, suffix]; org and neorg only treat a whole line as an image. */
function imagePattern(format: NoteFormat | undefined): RegExp {
  if (format === 'neorg') return new RegExp(String.raw`^(\s*\{)([^}\n]+${EXTENSION})(\}(?:\[[^\]\n]*\])?\s*)$`, 'gim');
  if (format === 'org') return new RegExp(String.raw`^(\s*\[\[file:)([^\]\n]+${EXTENSION})(\]\](?:\[[^\]\n]*\])?\s*)$`, 'gim');
  return /(!\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g;
}

export function mapImagePaths(content: string, format: NoteFormat | undefined, map: (path: string) => string): string {
  return content.replace(
    imagePattern(format),
    (_match, prefix: string, path: string, suffix: string) => `${prefix}${map(path)}${suffix}`,
  );
}

/** A picked photo or other file outside the repository, readable only on this device. */
export function isDeviceImage(path: string): boolean {
  return /^(file|content|ph|asset):/i.test(path);
}

const isRepoImage = (path: string): boolean => !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(path);

/** Folder of a repo path, without a trailing slash; empty at the top of the repository. */
export function folderOf(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf('/')));
}

function decode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** Markdown destinations are URLs: spaces and parentheses would end them early. */
function encodeForMarkdown(path: string): string {
  return path
    .split('/')
    .map(encodeURIComponent)
    .join('/')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

/** Repo path that an image reference in a note inside `folder` points to, or null if it leaves the repository. */
function resolveInRepo(folder: string, reference: string): string | null {
  const segments = reference.startsWith('/') || !folder ? [] : folder.split('/');
  for (const segment of reference.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment !== '..') segments.push(segment);
    else if (segments.pop() === undefined) return null;
  }
  return segments.join('/');
}

function relativeTo(folder: string, repoPath: string): string {
  const from = folder ? folder.split('/') : [];
  const to = repoPath.split('/');
  let shared = 0;
  while (shared < from.length && shared < to.length - 1 && from[shared] === to[shared]) shared += 1;
  return [...from.slice(shared).map(() => '..'), ...to.slice(shared)].join('/');
}

/** Points images stored in the repository at the clone, so they can be drawn. */
export function showRepoImages(
  content: string,
  format: NoteFormat | undefined,
  notePath: string,
  cloneUri: string,
): string {
  const markdown = format !== 'neorg' && format !== 'org';
  return mapImagePaths(content, format, (path) => {
    if (!isRepoImage(path)) return path;
    const repoPath = resolveInRepo(folderOf(notePath), markdown ? decode(path) : path);
    if (!repoPath) return path;
    return joinFileUri(cloneUri, repoPath).replace(/\(/g, '%28').replace(/\)/g, '%29');
  });
}

/** Keeps relative image references working when a note moves to another folder. */
export function moveRepoImages(content: string, format: NoteFormat | undefined, from: string, to: string): string {
  if (from === to) return content;
  const markdown = format !== 'neorg' && format !== 'org';
  return mapImagePaths(content, format, (path) => {
    if (!isRepoImage(path) || path.startsWith('/')) return path;
    const repoPath = resolveInRepo(from, markdown ? decode(path) : path);
    if (!repoPath) return path;
    const moved = relativeTo(to, repoPath);
    return markdown ? encodeForMarkdown(moved) : moved;
  });
}
