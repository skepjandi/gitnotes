import { Linking } from 'react-native';

export const GUIDES_BASE_URL = 'https://gitnotes.org/guides';

export const GUIDE_SLUGS = [
  'getting-started',
  'where-to-store-your-notes',
  'connect-your-account',
  'saving-and-syncing',
  'fixing-clashes',
  'ai-assistant',
  'capture-and-organize',
  'publish-your-notes',
  'glossary',
] as const;

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

export const GUIDE_TITLES: Record<GuideSlug, string> = {
  'getting-started': 'Getting started',
  'where-to-store-your-notes': 'Where to store your notes',
  'connect-your-account': 'Connect your account',
  'saving-and-syncing': 'Saving and syncing',
  'fixing-clashes': 'Fixing clashes',
  'ai-assistant': 'AI assistant',
  'capture-and-organize': 'Capture and organize',
  'publish-your-notes': 'Publish your notes',
  glossary: 'Plain-English glossary',
};

/** Guides index when no slug is given. */
export function guideUrl(slug?: GuideSlug): string {
  return slug ? `${GUIDES_BASE_URL}/${slug}` : GUIDES_BASE_URL;
}

export function openGuide(slug?: GuideSlug): void {
  void Linking.openURL(guideUrl(slug)).catch(() => undefined);
}
