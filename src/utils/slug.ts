/** Lower-case words joined by hyphens. Letters of every script are kept; empty when there are none. */
export function slugify(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/** File systems allow 255 bytes per name; a letter takes up to 3 of them. */
const MAX_FILE_NAME_LETTERS = 80;

/** File name, without extension, for something the user titled. */
export function fileNameSlug(title: string, fallback = 'untitled'): string {
  return Array.from(slugify(title)).slice(0, MAX_FILE_NAME_LETTERS).join('').replace(/-+$/, '') || fallback;
}
