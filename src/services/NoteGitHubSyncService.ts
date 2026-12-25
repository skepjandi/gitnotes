import type { NoteColor, NoteFormat } from '../models/Note';

export function canPersistNoteTags(format?: string): boolean {
  return format === 'markdown' || format === 'neorg' || format === 'org';
}

function joinTags(tags: string[]): string {
  return tags.map((tag) => tag.trim()).filter(Boolean).join(', ');
}

function splitLines(value: string): string[] {
  return value.length === 0 ? [] : value.split('\n');
}

function upsertMarkdownTags(content: string, tags: string[]): string {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) {
    return tags.length > 0 ? `---\ntags: [${joinTags(tags)}]\n---\n\n${content}` : content;
  }

  const body = content.slice(match[0].length);
  const lines = splitLines(match[1]).filter((line) => !/^tags\s*:/i.test(line.trim()));
  if (tags.length > 0) {
    lines.push(`tags: [${joinTags(tags)}]`);
  }

  if (lines.length === 0) {
    return body.replace(/^\n+/, '');
  }

  return `---\n${lines.join('\n')}\n---\n\n${body.replace(/^\n+/, '')}`;
}

// Mutates / inserts a `color: <value>` line in the markdown frontmatter.
// `color === null/undefined` removes the field. Adds a frontmatter block
// when none exists and the color is set; leaves un-fronted notes untouched
// when clearing.
function upsertMarkdownColor(content: string, color: NoteColor | null | undefined): string {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) {
    if (!color) return content;
    return `---\ncolor: ${color}\n---\n\n${content}`;
  }

  const body = content.slice(match[0].length);
  const lines = splitLines(match[1]).filter((line) => !/^color\s*:/i.test(line.trim()));
  if (color) {
    lines.push(`color: ${color}`);
  }

  if (lines.length === 0) {
    return body.replace(/^\n+/, '');
  }

  return `---\n${lines.join('\n')}\n---\n\n${body.replace(/^\n+/, '')}`;
}

function upsertOrgColor(content: string, color: NoteColor | null | undefined): string {
  const lines = splitLines(content);
  const index = lines.findIndex((line) => /^#\+COLOR:/i.test(line.trim()));

  if (index === -1) {
    if (!color) return content;
    return `#+COLOR: ${color}\n${content}`;
  }

  if (!color) {
    lines.splice(index, 1);
    return lines.join('\n').replace(/^\n+/, '');
  }

  lines[index] = `#+COLOR: ${color}`;
  return lines.join('\n');
}

function upsertNeorgColor(content: string, color: NoteColor | null | undefined): string {
  const lines = splitLines(content);
  const startIndex = lines.findIndex((line) => line.trim() === '@document.meta');

  if (startIndex === -1) {
    if (!color) return content;
    return `@document.meta\ncolor: ${color}\n@end\n\n${content}`;
  }

  const endIndex = lines.findIndex((line, idx) => idx > startIndex && line.trim() === '@end');
  if (endIndex === -1) return content;

  const metaLines = lines.slice(startIndex + 1, endIndex).filter((line) => !/^color\s*:/i.test(line.trim()));
  if (color) {
    metaLines.push(`color: ${color}`);
  }

  return [
    ...lines.slice(0, startIndex + 1),
    ...metaLines,
    ...lines.slice(endIndex),
  ].join('\n');
}

export function applyNoteColorToContent(
  content: string,
  format: NoteFormat | undefined,
  color: NoteColor | null | undefined,
): string {
  if (!canPersistNoteTags(format)) return content;
  if (format === 'markdown') return upsertMarkdownColor(content, color);
  if (format === 'org') return upsertOrgColor(content, color);
  if (format === 'neorg') return upsertNeorgColor(content, color);
  return content;
}

function upsertOrgTags(content: string, tags: string[]): string {
  const lines = splitLines(content);
  const index = lines.findIndex((line) => /^#\+FILETAGS:/i.test(line.trim()));

  if (index === -1) {
    if (tags.length === 0) return content;
    return `#+FILETAGS: :${tags.map((tag) => tag.trim()).filter(Boolean).join(':')}:\n\n${content}`;
  }

  if (tags.length === 0) {
    lines.splice(index, 1);
    return lines.join('\n').replace(/^\n+/, '');
  }

  lines[index] = `#+FILETAGS: :${tags.map((tag) => tag.trim()).filter(Boolean).join(':')}:`;
  return lines.join('\n');
}

function upsertNeorgTags(content: string, tags: string[]): string {
  const lines = splitLines(content);
  const startIndex = lines.findIndex((line) => line.trim() === '@document.meta');

  if (startIndex === -1) {
    if (tags.length === 0) return content;
    return `@document.meta\ncategories: [${joinTags(tags)}]\n@end\n\n${content}`;
  }

  const endIndex = lines.findIndex((line, idx) => idx > startIndex && line.trim() === '@end');
  if (endIndex === -1) return content;

  const metaLines = lines.slice(startIndex + 1, endIndex).filter((line) => !/^categories\s*:/i.test(line.trim()));
  if (tags.length > 0) {
    metaLines.push(`categories: [${joinTags(tags)}]`);
  }

  if (metaLines.length === 0) {
    return content;
  }

  return [
    ...lines.slice(0, startIndex + 1),
    ...metaLines,
    ...lines.slice(endIndex),
  ].join('\n');
}

export function applyNoteTagsToContent(content: string, format?: NoteFormat, tags: string[] = []): string {
  if (!canPersistNoteTags(format)) return content;
  if (format === 'markdown') return upsertMarkdownTags(content, tags);
  if (format === 'org') return upsertOrgTags(content, tags);
  if (format === 'neorg') return upsertNeorgTags(content, tags);
  return content;
}
