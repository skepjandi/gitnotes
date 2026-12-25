/**
 * Appends a plain relative path to a `file://` directory URI. Every segment is
 * percent-encoded: in a raw URI, `#` and `?` cut the path short, `%` starts an
 * escape, and Android reads `:` as a scheme separator. Such names are valid in
 * a repository, so "C#.md" or "Why?.md" must reach the file system unchanged.
 */
export function joinFileUri(rootUri: string, relativePath: string): string {
  const root = rootUri.endsWith('/') ? rootUri : `${rootUri}/`;
  return root + relativePath.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
}
