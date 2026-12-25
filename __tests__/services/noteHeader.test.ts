import {
  applyNoteColorToContent,
  applyNoteTagsToContent,
  readNoteColor,
  readNoteTags,
} from '@/services/NoteGitHubSyncService';
import type { NoteFormat } from '@/models/Note';

type Case = [name: string, format: NoteFormat, content: string, tags: string[]];

const CASES: Case[] = [
  ['a YAML list', 'markdown', '---\ntitle: Plan\ntags:\n  - work\n  - plan\ndate: 2026-01-01\n---\n# Plan\n', ['work', 'plan']],
  ['a YAML list without indent', 'markdown', '---\ntags:\n- work\n- plan\naliases:\n- p\n---\n# Plan\n', ['work', 'plan']],
  ['a YAML list with a gap and a comment', 'markdown', '---\ntags: # mine\n\n  - work # daily\n  - plan\n---\n', ['work', 'plan']],
  ['an inline list', 'markdown', '---\ntags: [work, plan]\ntitle: x\n---\n\n\n# Plan', ['work', 'plan']],
  ['an inline list over several lines', 'markdown', '---\ntags: [\n  work,\n  plan\n]\ntitle: x\n---\n', ['work', 'plan']],
  ['quoted tags', 'markdown', '---\ntags: ["work, daily", \'plan\']\n---\n', ['work, daily', 'plan']],
  ['plain tags', 'markdown', '---\ntags: work, plan\n---\n', ['work', 'plan']],
  ['Windows line breaks', 'markdown', '---\r\ntags: [work, plan]\r\n---\r\n# Plan\r\n', ['work', 'plan']],
  ['a Neorg list over several lines', 'neorg', '@document.meta\ntitle: x\ncategories: [\n  work\n  plan\n]\n@end\n\n* Plan\n', ['work', 'plan']],
  ['an inline Neorg list', 'neorg', '@document.meta\n  categories: [work, plan]\n@end\n* Plan\n', ['work', 'plan']],
  ['Org file tags', 'org', '#+TITLE: x\n#+FILETAGS: :work:plan:\n\n* Plan\n', ['work', 'plan']],
  ['Org file tags without colons', 'org', '#+filetags: work plan\n* Plan\n', ['work', 'plan']],
];

describe('note header', () => {
  it.each(CASES)('reads %s and does not touch it when saving', (_name, format, content, tags) => {
    expect(readNoteTags(content, format)).toEqual(tags);
    expect(applyNoteTagsToContent(content, format, tags)).toBe(content);
    expect(applyNoteColorToContent(content, format, undefined)).toBe(content);
  });

  it.each(CASES)('changes %s in place', (_name, format, content, _tags) => {
    const changed = applyNoteTagsToContent(content, format, ['work', 'new']);
    expect(readNoteTags(changed, format)).toEqual(['work', 'new']);
    expect(changed).not.toMatch(/plan\b/);
    expect(readNoteTags(applyNoteTagsToContent(changed, format, []), format) ?? []).toEqual([]);
  });

  it('keeps the style and the neighbours of a YAML list', () => {
    const [, , content] = CASES[0];
    expect(applyNoteTagsToContent(content, 'markdown', ['home'])).toBe(
      '---\ntitle: Plan\ntags:\n  - home\ndate: 2026-01-01\n---\n# Plan\n',
    );
    expect(applyNoteTagsToContent(content, 'markdown', [])).toBe('---\ntitle: Plan\ndate: 2026-01-01\n---\n# Plan\n');
  });

  it.each([
    ['markdown', '---\ntags: [work]\n---\n\n# Plan\n', '# Plan\n'],
    ['neorg', '@document.meta\ncategories: [work]\n@end\n\n* Plan\n', '* Plan\n'],
    ['org', '#+FILETAGS: :work:\n\n* Plan\n', '* Plan\n'],
  ] as const)('adds and removes the header of a %s note', (format, tagged, plain) => {
    expect(applyNoteTagsToContent(plain, format, ['work'])).toBe(tagged);
    expect(applyNoteTagsToContent(tagged, format, [])).toBe(plain);
  });

  it('leaves the color of another app alone until a color is chosen', () => {
    const content = '---\ncolor: "#ff8800"\ncover:\n  color: red\n---\n# Plan\n';
    expect(readNoteColor(content, 'markdown')).toBeUndefined();
    expect(applyNoteColorToContent(content, 'markdown', null)).toBe(content);
    expect(applyNoteColorToContent(content, 'markdown', 'blue')).toBe('---\ncolor: blue\ncover:\n  color: red\n---\n# Plan\n');
  });

  it.each([
    ['markdown', '---\ncolor: blue\n---\n# Plan\n'],
    ['neorg', '@document.meta\ncolor: blue\n@end\n* Plan\n'],
    ['org', '#+COLOR: blue\n* Plan\n'],
  ] as const)('reads, changes and removes the color of a %s note', (format, content) => {
    expect(readNoteColor(content, format)).toBe('blue');
    expect(applyNoteColorToContent(content, format, 'pink')).toBe(content.replace('blue', 'pink'));
    expect(readNoteColor(applyNoteColorToContent(content, format, null), format)).toBeUndefined();
  });

  it('writes tags that need quotes so that they can be read again', () => {
    const tags = ['a, b', '#x', 'key: value'];
    expect(readNoteTags(applyNoteTagsToContent('text', 'markdown', tags), 'markdown')).toEqual(tags);
  });
});
