import * as FileSystem from 'expo-file-system/legacy';

import type { Note, NoteFormat } from '../models/Note';
import { joinFileUri } from '../utils/fileUri';
import { mimeFromPath, resolveGitnotesImageUris } from '../utils/gitnotesImageResolver';
import { folderOf, isDeviceImage, mapImagePaths, showRepoImages } from '../utils/noteImages';
import { GitFsService } from './git/GitFsService';

function imageName(uri: string): string {
  const name = (uri.split(/[?#]/)[0].split('/').pop() ?? '').replace(/[^a-zA-Z0-9._-]/g, '_');
  return name.includes('.') ? name : `${name || 'image'}.jpg`;
}

/**
 * Copies images that exist only on this device into `images/` beside the note
 * and links them relatively, so they are committed with it. Until then the note
 * holds a path into the app's cache, which no other device can read and the
 * system may empty at any time.
 */
export async function storeNoteImages(params: {
  content: string;
  format: NoteFormat | undefined;
  repoPath: string;
  filePath: string;
}): Promise<string> {
  const { content, format, repoPath, filePath } = params;
  const uris = new Set<string>();
  mapImagePaths(content, format, (path) => {
    if (isDeviceImage(path)) uris.add(path);
    return path;
  });
  if (uris.size === 0) return content;

  const folder = folderOf(filePath);
  const imagesUri = joinFileUri(GitFsService.workingTreeUri({ repoPath }), folder ? `${folder}/images` : 'images');
  await FileSystem.makeDirectoryAsync(imagesUri, { intermediates: true });

  const stored = new Map<string, string>();
  for (const uri of uris) {
    const target = joinFileUri(imagesUri, imageName(uri));
    if (!(await FileSystem.getInfoAsync(target)).exists) {
      // An image that is already gone keeps its reference; there is nothing to copy.
      if (!(await FileSystem.getInfoAsync(uri)).exists) continue;
      await FileSystem.copyAsync({ from: uri, to: target });
    }
    stored.set(uri, `images/${imageName(uri)}`);
  }
  return mapImagePaths(content, format, (path) => stored.get(path) ?? path);
}

/** The note's content with its images as `data:` URIs, for use outside the app. */
export async function embedNoteImages(note: Note): Promise<string> {
  if (!note.repo || !note.filePath) return resolveGitnotesImageUris(note.content);

  const cloneUri = GitFsService.workingTreeUri({ repoPath: note.repo });
  const content = showRepoImages(note.content, note.format, note.filePath, cloneUri);
  const embedded = new Map<string, string>();
  mapImagePaths(content, note.format, (path) => {
    if (path.startsWith(cloneUri)) embedded.set(path, path);
    return path;
  });
  for (const uri of embedded.keys()) {
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      embedded.set(uri, `data:${mimeFromPath(uri)};base64,${base64}`);
    } catch (error) {
      console.warn('[noteImageStorage] could not read image:', uri, error);
    }
  }
  return resolveGitnotesImageUris(mapImagePaths(content, note.format, (path) => embedded.get(path) ?? path));
}
