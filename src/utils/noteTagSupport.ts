export function canPersistNoteTags(format?: string): format is 'markdown' | 'neorg' | 'org' {
  return format === 'markdown' || format === 'neorg' || format === 'org';
}
