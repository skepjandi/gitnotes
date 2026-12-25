import { isNoteColor, type NoteColor, type NoteFormat } from '../models/Note';
import { canPersistNoteTags } from '../utils/noteTagSupport';

/**
 * Reads and writes the tags and the color in the header of a note file. A
 * header belongs to the user as much as the text does: only the field that
 * changes is touched, everything else keeps its order, style and line breaks.
 */

interface Header {
  before: string;
  lines: string[];
  after: string;
  eol: string;
}

interface Field {
  start: number;
  end: number;
  value: string;
}

const HEADER_PATTERN = {
  markdown: /^(---[ \t]*\r?\n)((?:.*\r?\n)*?)(---[ \t]*(?:\r?\n[\s\S]*)?)$/,
  neorg: /^((?:[ \t]*\r?\n)*[ \t]*@document\.meta[ \t]*\r?\n)((?:.*\r?\n)*?)([ \t]*@end[ \t]*(?:\r?\n[\s\S]*)?)$/,
};

function readHeader(content: string, format: 'markdown' | 'neorg'): Header | null {
  const match = content.match(HEADER_PATTERN[format]);
  if (!match) return null;
  const eol = match[1].endsWith('\r\n') ? '\r\n' : '\n';
  return { before: match[1], lines: match[2].split(/\r?\n/).slice(0, -1), after: match[3], eol };
}

function writeHeader({ before, lines, after, eol }: Header): string {
  if (lines.every((line) => !line.trim())) return after.replace(/^.*(\r?\n|$)/, '').replace(/^(\r?\n)+/, '');
  return `${before}${lines.map((line) => line + eol).join('')}${after}`;
}

/** Finds `key: value`, including a value that goes on in the next lines. YAML indents only nested keys. */
function findField(lines: string[], format: 'markdown' | 'neorg', key: string): Field | null {
  const pattern = new RegExp(`^${format === 'neorg' ? '\\s*' : ''}${key}\\s*:`, 'i');
  const start = lines.findIndex((line) => pattern.test(line));
  if (start === -1) return null;

  const indent = lines[start].search(/\S/);
  let end = start + 1;
  let value = lines[start].replace(pattern, '').trim();
  if (value.startsWith('[') && !value.includes(']')) {
    const close = lines.findIndex((line, index) => index > start && line.includes(']'));
    if (close !== -1) end = close + 1;
  } else {
    // More indented lines and list items belong to the field, blank ones only between those.
    for (let index = end; index < lines.length; index += 1) {
      const line = lines[index];
      if (!line.trim()) continue;
      if (line.search(/\S/) <= indent && !/^\s*-(\s|$)/.test(line)) break;
      end = index + 1;
    }
  }
  value = [value, ...lines.slice(start + 1, end)].join('\n').trim();
  return { start, end, value };
}

function unquote(value: string): string {
  const trimmed = value.trim();
  return /^(["']).*\1$/s.test(trimmed) ? trimmed.slice(1, -1) : trimmed;
}

function parseTagList(raw: string): string[] {
  const value = raw.startsWith('[') ? raw : raw.replace(/(^|\s)#(\s.*)?$/gm, '').trim();
  if (value === '~' || value === 'null') return [];
  if (/^-(\s|$)/.test(value)) {
    return value
      .split('\n')
      .map((line) => unquote(line.replace(/^\s*-\s*/, '')))
      .filter(Boolean);
  }
  const inner = value.startsWith('[') ? value.slice(1, value.includes(']') ? value.lastIndexOf(']') : undefined) : value;
  return (inner.match(/\s*(?:"[^"]*"|'[^']*'|[^,\n]+)/g) ?? []).map(unquote).filter(Boolean);
}

function formatTag(tag: string): string {
  return /^[-?!&*|>%@`#'"{]|[,[\]]|: |:$| #/.test(tag) ? `"${tag.replace(/"/g, "'")}"` : tag;
}

const ORG_TAGS = /^#\+FILETAGS:.*$/im;
const ORG_COLOR = /^#\+COLOR:.*$/im;
const TAGS_KEY = { markdown: 'tags', neorg: 'categories' };

/** The tags in the header, or undefined when it has no field for them. */
export function readNoteTags(content: string, format?: NoteFormat): string[] | undefined {
  if (!canPersistNoteTags(format)) return undefined;
  if (format === 'org') {
    const line = content.match(ORG_TAGS)?.[0];
    return line?.replace(/^#\+FILETAGS:/i, '').split(/[:\s]+/).filter(Boolean);
  }
  const field = findField(readHeader(content, format)?.lines ?? [], format, TAGS_KEY[format]);
  return field ? parseTagList(field.value) : undefined;
}

/** The color the app gave the note. Other values, e.g. of another app, are not ours. */
export function readNoteColor(content: string, format?: NoteFormat): NoteColor | undefined {
  if (!canPersistNoteTags(format)) return undefined;
  const raw =
    format === 'org'
      ? content.match(ORG_COLOR)?.[0].replace(/^#\+COLOR:/i, '')
      : findField(readHeader(content, format)?.lines ?? [], format, 'color')?.value;
  const color = unquote(raw ?? '');
  return isNoteColor(color) ? color : undefined;
}

function replaceOrgLine(content: string, pattern: RegExp, line: string | null, separator: string): string {
  if (!pattern.test(content)) return line === null ? content : `${line}${separator}${content}`;
  if (line !== null) return content.replace(pattern, () => line);
  return content.replace(new RegExp(`${pattern.source}\\n?`, pattern.flags), '').replace(/^\n+/, '');
}

function replaceField(content: string, format: 'markdown' | 'neorg', key: string, lines: string[]): string {
  const header = readHeader(content, format);
  if (!header) {
    if (lines.length === 0) return content;
    const [open, close] = format === 'markdown' ? ['---', '---'] : ['@document.meta', '@end'];
    return `${open}\n${lines.join('\n')}\n${close}\n\n${content}`;
  }
  const field = findField(header.lines, format, key);
  const next = [...header.lines];
  next.splice(field?.start ?? next.length, field ? field.end - field.start : 0, ...lines);
  return writeHeader({ ...header, lines: next });
}

export function applyNoteTagsToContent(content: string, format?: NoteFormat, tags: string[] = []): string {
  if (!canPersistNoteTags(format)) return content;
  const wanted = tags.map((tag) => tag.trim()).filter(Boolean);
  const current = readNoteTags(content, format);
  if (JSON.stringify(wanted) === JSON.stringify(current ?? [])) return content;

  if (format === 'org') {
    return replaceOrgLine(content, ORG_TAGS, wanted.length > 0 ? `#+FILETAGS: :${wanted.join(':')}:` : null, '\n\n');
  }
  const key = TAGS_KEY[format];
  const header = readHeader(content, format);
  const field = header && findField(header.lines, format, key);
  const item = header && field ? header.lines.slice(field.start + 1, field.end).find((line) => /^\s*-\s/.test(line)) : null;
  const list = item
    ? [`${key}:`, ...wanted.map((tag) => `${item.slice(0, item.indexOf('-'))}- ${formatTag(tag)}`)]
    : [`${key}: [${wanted.map(formatTag).join(', ')}]`];
  return replaceField(content, format, key, wanted.length > 0 ? list : []);
}

export function applyNoteColorToContent(
  content: string,
  format: NoteFormat | undefined,
  color: NoteColor | null | undefined,
): string {
  if (!canPersistNoteTags(format)) return content;
  if ((color ?? undefined) === readNoteColor(content, format)) return content;
  if (format === 'org') return replaceOrgLine(content, ORG_COLOR, color ? `#+COLOR: ${color}` : null, '\n');
  return replaceField(content, format, 'color', color ? [`color: ${color}`] : []);
}
